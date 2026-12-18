# Docker notes: put Sokoni in containers and deploy it on Railway

This is the only guide you need. By the end you will:

1. understand what a container is,
2. run your own first container,
3. run Sokoni's backend and frontend as containers on your computer,
4. deploy both on Railway with a PostgreSQL database and storage that does not disappear.

The project has two Dockerfiles. Each one is a single file that works on its own:

```
backend/Dockerfile      packages the Django API
frontend/Dockerfile     packages the React app
```

---

## 1. What is a container?

You wrote a program. It works on your computer, but on a friend's computer it fails: another Python version, a missing library, a different setting. "It works on my machine."

A **container** solves this by packing the program together with everything it needs (Python, libraries, files) into one sealed box. The box runs the same way on your laptop, your friend's laptop and a server.

A container is not a full virtual machine. It shares your computer's operating system, so it starts in seconds and is small.

| Word | What it is | Kitchen picture |
|---|---|---|
| **Dockerfile** | a text file with the steps to build the box | the recipe |
| **Image** | the finished, read-only package | the frozen meal |
| **Container** | a running copy of an image | the meal on the table |
| **Registry** | a place that stores images (Docker Hub) | the supermarket |
| **Volume** | a folder that lives outside the container | a lunchbox that stays when the plate is thrown away |
| **Port mapping** | connects a port on your computer to a port inside the container | a door in the wall |
| **Environment variable** | a setting given to the container when it starts | a note on the box |

Remember this rule, because the rest of the guide depends on it:

> **A container's own files disappear when the container is removed.** Anything that must survive (a database, uploaded pictures) belongs in a volume or in a separate database service.

---

## 2. Install Docker

| System | What to do |
|---|---|
| Windows 10 or 11 | Install **Docker Desktop** from <https://docs.docker.com/desktop/>. Keep "Use WSL 2" ticked. Restart if asked. |
| macOS | Install Docker Desktop for your chip (Apple or Intel). |
| Linux | Follow <https://docs.docker.com/engine/install/> for your distribution. |

Open Docker Desktop and wait until it says it is running. Then check in a terminal:

```bash
docker --version
docker run hello-world
```

If you see "Hello from Docker!" it works. If you get "cannot connect to the Docker daemon", Docker Desktop is not running yet.

---

## 3. Your first container

### Run someone else's image

```bash
docker run -d --name web -p 8080:80 nginx
```

Open <http://localhost:8080>. You are looking at the nginx web server, running in a container.

- `-d` run in the background
- `--name web` a name we can use later
- `-p 8080:80` **computer port 8080 : container port 80**

```bash
docker ps              # running containers
docker logs web        # what it printed
docker stop web        # stop it
docker rm web          # delete it
```

### Build your own image

Make a new empty folder anywhere (not inside Sokoni) with two files.

`app.py`

```python
import os
from http.server import BaseHTTPRequestHandler, HTTPServer

class Hello(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"Hello from my first container!\n")

port = int(os.getenv("PORT", "8000"))
HTTPServer(("0.0.0.0", port), Hello).serve_forever()
```

`Dockerfile`

```dockerfile
FROM python:3.12-slim
WORKDIR /app
COPY app.py .
CMD ["python", "app.py"]
```

Read the Dockerfile as a recipe: start from Python, work in `/app`, copy my file in, and run it when the container starts.

```bash
docker build -t hello .
docker run -d --name hello -p 9000:8000 hello
```

Open <http://localhost:9000>. Now run a second copy with a different port setting:

```bash
docker run -d --name hello2 -e PORT=5000 -p 9001:5000 hello
```

Open <http://localhost:9001>. Same image, different setting. That is how we will change Sokoni's ports.

Clean up: `docker rm -f hello hello2`.

### Commands you will use all the time

| Command | Does |
|---|---|
| `docker build -t name folder` | build an image from the Dockerfile in `folder` |
| `docker run ...` | start a container from an image |
| `docker ps` / `docker ps -a` | running / all containers |
| `docker logs name` | read what a container printed (use `-f` to follow) |
| `docker exec -it name sh` | open a shell inside a running container |
| `docker stop name` / `docker rm name` | stop / delete a container |
| `docker images` / `docker rmi name` | list / delete images |
| `docker volume ls` | list volumes |

---

## 4. Prepare Sokoni (three small edits)

Out of the box Sokoni uses SQLite and a local `media/` folder. To run in containers it must also be able to read a PostgreSQL address (`DATABASE_URL`) and keep uploads in a folder we choose. Make these edits yourself, then the same code works on your computer, in Docker and on Railway.

### 4.1 `backend/config/settings.py`

**a) Database.** Replace the `DATABASES = { ... }` block with:

```python
# ---------- database ----------
# DATABASE_URL set (Docker, Railway) -> PostgreSQL. Not set -> SQLite, as before.
if os.getenv("DATABASE_URL"):
    import dj_database_url

    DATABASES = {"default": dj_database_url.parse(os.environ["DATABASE_URL"], conn_max_age=600)}
else:
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }
```

A database address looks like `postgresql://user:password@host:5432/dbname`. `dj_database_url` turns it into Django's settings. (The Dockerfile installs `dj-database-url`; you only need it on your own computer if you set `DATABASE_URL` there.)

**b) Uploads folder.** Replace `MEDIA_ROOT = BASE_DIR / "media"` with:

```python
MEDIA_ROOT = Path(os.getenv("MEDIA_ROOT") or BASE_DIR / "media")
```

**c) Admin login behind Railway's HTTPS.** Add this line next to `ALLOWED_HOSTS`:

```python
CSRF_TRUSTED_ORIGINS = [o for o in os.getenv("CSRF_TRUSTED_ORIGINS", "").split(",") if o]
```

and inside the existing `if not DEBUG:` block at the bottom, add:

```python
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")  # Railway forwards https as http
```

### 4.2 `backend/config/urls.py`

Django only serves uploaded pictures by itself while `DEBUG=True`. On a server `DEBUG` is `False`, so serve them ourselves.

Replace these two lines at the top

```python
from django.conf.urls.static import static
from django.urls import include, path
```

with

```python
from django.urls import include, path, re_path
from django.views.static import serve
```

and replace the last line, `urlpatterns += static(...)`, with

```python
urlpatterns += [
    re_path(r"^media/(?P<path>.*)$", serve, {"document_root": settings.MEDIA_ROOT}),
]
```

This is fine for learning. A big shop would keep pictures in a storage service such as S3.

Run `python manage.py test` to check nothing broke.

---

## 5. The backend Dockerfile

`backend/Dockerfile`, step by step:

| Line | Meaning |
|---|---|
| `FROM python:3.12-slim` | start from an image that has Python |
| `ENV PYTHONUNBUFFERED=1 ...` | print logs at once, no `.pyc` files |
| `WORKDIR /app` | run everything from the `/app` folder |
| `COPY requirements.txt .` then `RUN pip install ...` | install libraries first. Docker keeps this step cached until `requirements.txt` changes, so rebuilds are fast |
| `COPY manage.py .`, `COPY config config`, `COPY core core` | copy **only the code**. We deliberately do not copy `.env`, `db.sqlite3` or `env/`, so no secret ends up in the image |
| `ENV MEDIA_ROOT=/app/media` | uploaded pictures go to this folder |
| `EXPOSE 8000` | documentation: the app uses port 8000 |
| `CMD [...]` | runs at start: `migrate`, create the admin if asked, then start **gunicorn** (a production web server, unlike `runserver`) |

Two details in the `CMD`:

- `--bind 0.0.0.0:${PORT:-8000}` means "use the `PORT` variable, or 8000 if it is not set". Railway sets `PORT`.
- `createsuperuser --noinput` creates an admin from the variables `DJANGO_SUPERUSER_USERNAME`, `DJANGO_SUPERUSER_EMAIL` and `DJANGO_SUPERUSER_PASSWORD`. Without them it does nothing.

---

## 6. The frontend Dockerfile and its port

`frontend/Dockerfile` has two things to understand.

**The API address is built in.** React is turned into plain files by `npm run build`, and Vite writes `VITE_API_URL` into them at that moment. So it is a **build** setting (`ARG`), not a start-up setting. If the backend address changes, rebuild the frontend.

**The port is a variable.** The last lines are:

```dockerfile
ENV PORT=3000
EXPOSE 3000
CMD ["sh", "-c", "serve -s dist -l tcp://0.0.0.0:${PORT}"]
```

`serve` is a small web server for the built files, and `-s` sends unknown addresses to `index.html` (React Router needs that for pages like `/customer/orders`).

**To change the port:**

- on your computer: `docker run -e PORT=5000 -p 5000:5000 sokoni-frontend` (set `PORT` for the container, and map the same number)
- only the outside number: `-p 8080:3000` opens it at <http://localhost:8080> without changing the container
- on Railway: it sets `PORT` for you

---

## 7. Run Sokoni in Docker on your computer

PowerShell, bash and zsh all accept these one-line commands.

### 7.1 Build both images

```bash
docker build -t sokoni-backend ./backend
docker build -t sokoni-frontend --build-arg VITE_API_URL=http://localhost:8000/api ./frontend
```

The first build takes a few minutes. Later ones are quick.

### 7.2 Quick version: backend with SQLite

```bash
docker run -d --name sokoni-backend -p 8000:8000 -v sokoni-data:/app/media sokoni-backend
docker run -d --name sokoni-frontend -p 3000:3000 sokoni-frontend
```

Open <http://localhost:3000>. The shop works but is empty (no products yet).

**Try this:** register, then `docker rm -f sokoni-backend` and run the first command again. Your account is gone, because SQLite's file lived inside the container. This is why we need a real database service next.

Clean up before continuing: `docker rm -f sokoni-backend sokoni-frontend`.

### 7.3 Proper version: backend with PostgreSQL

Containers can only find each other on a shared **network**, by name.

```bash
docker network create sokoni-net
docker run -d --name sokoni-db --network sokoni-net -e POSTGRES_USER=sokoni -e POSTGRES_PASSWORD=localpass -e POSTGRES_DB=sokoni -v sokoni-pgdata:/var/lib/postgresql/data postgres:16-alpine
docker run -d --name sokoni-backend --network sokoni-net -p 8000:8000 -e DATABASE_URL=postgresql://sokoni:localpass@sokoni-db:5432/sokoni -e DJANGO_SUPERUSER_USERNAME=admin1 -e DJANGO_SUPERUSER_EMAIL=me@example.com -e DJANGO_SUPERUSER_PASSWORD=ChooseALongPassword9 -v sokoni-media:/app/media sokoni-backend
docker run -d --name sokoni-frontend -p 3000:3000 sokoni-frontend
```

Wait ten seconds, then:

- open <http://localhost:3000> and log in as `admin1`. Because you made it with `createsuperuser`, you get the **Admin Dashboard**. Add a category and promote another user to vendor.
- `docker logs sokoni-backend` shows the migrations and the server starting.

**Prove the data is safe.** Replace the backend container:

```bash
docker rm -f sokoni-backend
```

Run the same `docker run ... sokoni-backend` command again. You can still log in as `admin1`: the database lives in the `sokoni-pgdata` volume, and uploaded pictures live in `sokoni-media`. Nothing was lost, although the container was destroyed.

Note: `seed_demo` refuses to run when `DEBUG=False` because its passwords are public. That is why the shop starts empty here. To practise with demo data on your own computer only, add `-e DEBUG=True` to the backend command and run `docker exec sokoni-backend python manage.py seed_demo`.

### 7.4 Clean up

```bash
docker rm -f sokoni-frontend sokoni-backend sokoni-db
docker network rm sokoni-net
docker volume rm sokoni-pgdata sokoni-media sokoni-data
```

---

## 8. Deploy on Railway

Railway builds your Dockerfiles from GitHub and runs them. You will make three things in one project: a **PostgreSQL** database, the **backend** and the **frontend**.

> I could not click through Railway for you, so menu names may differ slightly from today's screens. The ideas stay the same. If a button has moved, search the Railway docs at <https://docs.railway.com>.

### 8.0 Before you start

- Push your code, including your three edits from section 4, to your GitHub repository.
- Create a free account at <https://railway.com> (sign in with GitHub). Check the current pricing; trial credit has limits.
- Make a long random secret key and keep it for step 8.3:

```bash
python -c "import secrets; print(secrets.token_urlsafe(50))"
```

### 8.1 Create the project and the PostgreSQL database

1. **New Project**, then **Provision PostgreSQL** (or **+ New**, **Database**, **Add PostgreSQL**).
2. A service called **Postgres** appears. It is already attached to a volume, which is why a database survives restarts.
3. Open it, **Variables** tab. You will see `DATABASE_URL`. It looks like `postgresql://postgres:...@postgres.railway.internal:5432/railway`.

`postgres.railway.internal` is a private address that works only between services in your project. There is also `DATABASE_PUBLIC_URL` for connecting from your own computer (with DBeaver or `psql`). Never put either in your code or in GitHub.

### 8.2 Add the backend

1. **+ New**, **GitHub Repo**, choose your repository.
2. Open the new service, **Settings**:
   - **Root Directory:** `backend`. Railway finds `backend/Dockerfile` and builds it.
   - Rename the service to `backend` (optional but tidy).
3. **Settings**, **Networking**, **Generate Domain**. You get an address like `backend-production-xxxx.up.railway.app`. Write it down.

### 8.3 Backend variables

Open the backend's **Variables** tab and add:

| Variable | Value |
|---|---|
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (a *reference*: Railway fills in the database's address; use your database service's name if you renamed it) |
| `DEBUG` | `False` |
| `SECRET_KEY` | the long random key from 8.0 |
| `ALLOWED_HOSTS` | the backend's domain, without `https://` |
| `CSRF_TRUSTED_ORIGINS` | `https://` plus the backend's domain |
| `FRONTEND_URL` | `https://` plus the frontend's domain (add after step 8.5) |
| `DJANGO_SUPERUSER_USERNAME` | your admin's name |
| `DJANGO_SUPERUSER_EMAIL` | your email |
| `DJANGO_SUPERUSER_PASSWORD` | a long password |

Optional, as in `backend/.env.example`: `PAYPAL_CLIENT_ID`, `PAYPAL_SECRET`, `EMAIL_USER`, `EMAIL_PASSWORD`.

Railway redeploys when variables change. Open the **Deployments** tab and its logs: you should see the migrations, then "Listening at". Visit `https://<backend domain>/api/products/`. You should see `{"count":0,...}`.

Do not set `PORT`. Railway does that.

### 8.4 Persistent storage for uploaded pictures

Without this step, every picture a vendor uploads is deleted at the next deploy.

1. On the project canvas, right-click the **backend** service (or press `Ctrl+K` / `Cmd+K`) and choose **Attach volume** (or **Add Volume**).
2. **Mount path:** `/app/media`.

That is the same folder the Dockerfile uses (`MEDIA_ROOT=/app/media`). Anything written there now survives redeploys.

Things to know about volumes:

- A volume belongs to one service, and a service with a volume runs as a single copy.
- A redeploy of that service has a short pause.
- The container runs as the root user so it may write to the volume. This is simple, and fine for learning.
- Test it: upload a product picture as a vendor, trigger a redeploy (**Deployments**, **Redeploy**) and check the picture is still there.

### 8.5 Add the frontend

1. **+ New**, **GitHub Repo**, the same repository again.
2. **Settings**, **Root Directory:** `frontend`. Rename it to `frontend`.
3. **Variables**: `VITE_API_URL` = `https://<backend domain>/api` (remember the `/api` at the end).
4. **Settings**, **Networking**, **Generate Domain**.

`VITE_API_URL` is used while building, so after you change it, redeploy the frontend.

### 8.6 Connect them

1. Copy the frontend's domain.
2. In the backend's variables set `FRONTEND_URL=https://<frontend domain>`. This lets the browser call the API (CORS) and gives the links in emails the right address.
3. Open `https://<frontend domain>` and log in with your superuser.

### 8.7 Checklist when something fails

| Problem | Likely cause |
|---|---|
| Build fails | wrong **Root Directory** (it must be `backend` or `frontend`) |
| Backend crashes at start | check logs: missing `DATABASE_URL`; `DEBUG=False` without a `SECRET_KEY` |
| "Bad Request (400)" | `ALLOWED_HOSTS` does not match the domain (no `https://`, no slash) |
| Shop loads but says "Cannot reach the server" | `VITE_API_URL` wrong or missing: fix it and redeploy the frontend |
| Browser console shows a CORS error | `FRONTEND_URL` is wrong or lacks `https://` |
| Pictures vanish after a deploy | the volume is missing or not mounted at `/app/media` |
| Django `/admin/` login fails with "CSRF" | `CSRF_TRUSTED_ORIGINS` missing |
| Django `/admin/` has no colours | expected: static files are not served in this simple setup. The shop's own Admin Dashboard works normally |

---

## 9. What you learned, and what is not covered

- A container packs a program with everything it needs. An image is the package, a container is a running copy.
- A container's own files are temporary. Use a database service for data and a volume for files.
- Settings (ports, passwords, database address) come from **environment variables**, never from the code.
- Build-time settings (`ARG`) and run-time settings (`ENV`, `-e`) are different things.

**Not covered:** `docker compose` (starts several containers from one file), HTTPS certificates beyond Railway's, backups, health checks, background workers, and cloud storage for pictures. They are good next steps.

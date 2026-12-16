"""
DEMO DATA:   python manage.py seed_demo

Creates demo accounts, shops, categories, products with pictures and some past
orders, so a new learner sees a working shop (and charts) within a minute.

Safe to run more than once. It refuses to run when DEBUG=False, because the
demo passwords are public.
"""
import random
from datetime import timedelta
from io import BytesIO

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone
from PIL import Image, ImageDraw, ImageFont

from core.models import Category, Order, OrderItem, Payment, Product, Review, User, Vendor

# (username, password, role)
ACCOUNTS = [
    ("demo_admin", "Sokoni@Admin1", "admin"),
    ("demo_vendor", "Sokoni@Vendor1", "vendor"),
    ("demo_vendor2", "Sokoni@Vendor1", "vendor"),
    ("demo_customer", "Sokoni@Buyer1", "customer"),
]

SHOPS = {
    "demo_vendor": ("Nairobi Tech Hub", "Phones, audio and computer accessories."),
    "demo_vendor2": ("Rift Valley Crafts", "Handmade fashion and home goods."),
}

# (shop owner, category, title, price, stock, colour)
PRODUCTS = [
    ("demo_vendor", "Electronics", "Wireless Headphones", 4500, 25, "#1e3a8a"),
    ("demo_vendor", "Electronics", "Bluetooth Speaker", 3200, 18, "#0f766e"),
    ("demo_vendor", "Electronics", "Smartphone 128GB", 24500, 8, "#4c1d95"),
    ("demo_vendor", "Electronics", "Power Bank 20000mAh", 2800, 40, "#334155"),
    ("demo_vendor", "Computing", "Mechanical Keyboard", 5200, 12, "#7c2d12"),
    ("demo_vendor", "Computing", "Wireless Mouse", 1200, 4, "#155e75"),
    ("demo_vendor2", "Fashion", "Maasai Beaded Bracelet", 650, 60, "#9f1239"),
    ("demo_vendor2", "Fashion", "Canvas Tote Bag", 1100, 35, "#a16207"),
    ("demo_vendor2", "Fashion", "Leather Sandals", 1900, 15, "#78350f"),
    ("demo_vendor2", "Home", "Sisal Basket", 1500, 22, "#3f6212"),
    ("demo_vendor2", "Home", "Ceramic Mug Set", 1350, 0, "#1d4ed8"),
    ("demo_vendor2", "Home", "Soapstone Bowl", 2200, 9, "#57534e"),
]


def make_picture(title, colour):
    """Draw a simple product picture, so the demo needs no downloads."""
    image = Image.new("RGB", (800, 600), colour)
    draw = ImageDraw.Draw(image)
    for radius in range(260, 60, -50):
        draw.ellipse((400 - radius, 260 - radius, 400 + radius, 260 + radius), outline="white", width=2)
    font = ImageFont.load_default(size=46)
    draw.text((400, 500), title, fill="white", font=font, anchor="mm")
    buffer = BytesIO()
    image.save(buffer, format="JPEG", quality=85)
    return ContentFile(buffer.getvalue())


class Command(BaseCommand):
    """Django runs handle() when you type `python manage.py seed_demo`."""

    help = "Fill the database with demo accounts, products and orders."

    def handle(self, *args, **options):
        """Create everything that does not exist yet."""
        if not settings.DEBUG:
            raise CommandError("seed_demo is for development only (DEBUG=True).")

        users = {}
        for username, password, role in ACCOUNTS:
            user, created = User.objects.get_or_create(
                username=username,
                defaults={"email": f"{username}@example.com", "role": role,
                          "is_staff": role == "admin", "address": "Moi Avenue, Nairobi"},
            )
            if created:
                user.set_password(password)
                user.save()
            users[username] = user

        shops = {}
        for owner, (name, description) in SHOPS.items():
            shops[owner], _ = Vendor.objects.get_or_create(
                user=users[owner],
                defaults={"shop_name": name, "description": description, "is_approved": True},
            )

        products = []
        for owner, category_name, title, price, stock, colour in PRODUCTS:
            slug = "demo-" + title.lower().replace(" ", "-")
            category, _ = Category.objects.get_or_create(
                slug=category_name.lower(), defaults={"name": category_name}
            )
            product, created = Product.objects.get_or_create(
                slug=slug,
                defaults={
                    "vendor": shops[owner], "category": category, "title": title,
                    "price": price, "stock": stock,
                    "description": f"{title} from {shops[owner].shop_name}. A demo product for learning.",
                },
            )
            if created:
                product.image.save(f"{slug}.jpg", make_picture(title, colour))
            products.append(product)

        self.create_history(users["demo_customer"], products)

        self.stdout.write(self.style.SUCCESS("Demo data ready. Log in with:"))
        for username, password, role in ACCOUNTS:
            self.stdout.write(f"  {role:<9} {username:<15} {password}")

    def create_history(self, customer, products):
        """About 20 past orders spread over two weeks, so the charts have data."""
        if Order.objects.filter(customer=customer).exists():
            return
        random.seed(7)  # the same "random" history on every computer
        statuses = ["delivered"] * 11 + ["shipped"] * 3 + ["processing", "processing",
                    "confirmed", "confirmed", "pending", "pending"]

        for number, status in enumerate(statuses):
            when = timezone.now() - timedelta(days=13 - (number * 13) // len(statuses))
            order = Order.objects.create(
                customer=customer, address="Moi Avenue, Nairobi", status=status, created_at=when
            )
            total = 0
            for product in random.sample(products, random.randint(1, 3)):
                quantity = random.randint(1, 2)
                total += product.price * quantity
                OrderItem.objects.create(
                    order=order, product=product, vendor=product.vendor,
                    quantity=quantity, price=product.price, status=status,
                )
            order.total_amount = total
            order.save(update_fields=["total_amount"])
            paid = status in ("delivered", "shipped", "processing")
            Payment.objects.create(
                order=order, method="cash" if status != "delivered" and not paid else "paypal",
                amount=total, status="paid" if paid else "pending",
            )

        for item in OrderItem.objects.filter(order__customer=customer, status="delivered")[:8]:
            if item.product and not Review.objects.filter(product=item.product, user=customer).exists():
                Review.objects.create(
                    product=item.product, user=customer, rating=random.choice([4, 5, 5, 3]),
                    comment=random.choice(["Great quality.", "Arrived on time.", "Good value for money."]),
                )

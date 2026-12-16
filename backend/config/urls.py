"""
ROOT ADDRESSES of the server.

  /admin/   Django's built-in admin site
  /api/     our API (see core/urls.py)
  /media/   uploaded pictures (served by Django only while DEBUG=True)
"""
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("core.urls")),
]

urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

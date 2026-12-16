"""The "core" app: the whole shop."""
from django.apps import AppConfig


class CoreConfig(AppConfig):
    """Django's settings object for this app."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "core"

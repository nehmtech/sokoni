"""
PERMISSIONS: who is allowed to do what.

STUDENT: the React app hides buttons, but anyone can call the API directly.
The REAL security is here, on the server.
"""
from rest_framework.permissions import BasePermission


def is_admin(user):
    """True for users with the admin role and for Django superusers."""
    return bool(user and user.is_authenticated and (user.role == "admin" or user.is_superuser))


class IsAdminRole(BasePermission):
    """Put this on a view to let only admins in (everyone else gets 403)."""

    def has_permission(self, request, view):
        """Django REST Framework calls this before running the view."""
        return is_admin(request.user)

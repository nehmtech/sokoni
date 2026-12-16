"""
DATABASE MODELS: every table of the shop is described here.

STUDENT: read this file first. If you understand the tables, the rest of the project makes sense.

    User ──1:1── Vendor ──1:N── Product ──N:1── Category
     │                             │
     ├──1:1── Cart ──1:N── CartItem┘
     ├──1:N── WishlistItem
     ├──1:N── Review
     └──1:N── Order ──1:N── OrderItem (one per product bought)
                 └──1:1── Payment

After changing a model ALWAYS run:
    python manage.py makemigrations
    python manage.py migrate
"""
from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone


class User(AbstractUser):
    """Django's built-in user plus the fields our shop needs.

    `role` decides which dashboard the person gets (customer, vendor or admin).
    """

    ROLE_CHOICES = [
        ("customer", "Customer"),
        ("vendor", "Vendor"),
        ("admin", "Admin"),
    ]

    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default="customer")
    phone = models.CharField(max_length=20, blank=True)
    address = models.CharField(max_length=255, blank=True)  # remembered for the next checkout
    profile_image = models.ImageField(upload_to="profiles", blank=True, null=True)

    def __str__(self):
        """Shown in the Django admin and in the terminal."""
        return self.username


class Vendor(models.Model):
    """A shop. A user can own at most one; an admin must approve it before it sells."""

    user = models.OneToOneField(User, on_delete=models.CASCADE)
    shop_name = models.CharField(max_length=150)
    description = models.TextField(blank=True)
    logo = models.ImageField(upload_to="vendors", blank=True, null=True)
    is_approved = models.BooleanField(default=False)

    def __str__(self):
        """The shop's name."""
        return self.shop_name


class Category(models.Model):
    """A group of products (Electronics, Fashion, ...). `slug` is the URL-friendly name."""

    name = models.CharField(max_length=100)
    slug = models.SlugField(unique=True)

    class Meta:
        """Stops Django calling the plural "Categorys"."""

        verbose_name_plural = "Categories"

    def __str__(self):
        """The category's name."""
        return self.name


class Product(models.Model):
    """One thing a vendor sells. `stock` goes down at checkout and back up on cancel."""

    vendor = models.ForeignKey(Vendor, on_delete=models.CASCADE)
    category = models.ForeignKey(Category, on_delete=models.SET_NULL, null=True, blank=True)
    title = models.CharField(max_length=300)
    image = models.ImageField(upload_to="products", blank=True, null=True)
    slug = models.SlugField(unique=True)
    description = models.TextField(blank=True)
    price = models.DecimalField(max_digits=10, decimal_places=2)  # never use float for money
    stock = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)  # False = hidden from the shop
    created_at = models.DateTimeField(default=timezone.now, editable=False)

    def __str__(self):
        """The product's title."""
        return self.title


class Cart(models.Model):
    """Every user has one cart; it survives logging out."""

    user = models.OneToOneField(User, on_delete=models.CASCADE)

    def __str__(self):
        """Readable name for the admin."""
        return f"Cart of {self.user.username}"


class CartItem(models.Model):
    """A product (and how many) inside a cart."""

    cart = models.ForeignKey(Cart, on_delete=models.CASCADE)
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    quantity = models.PositiveIntegerField(default=1)

    def __str__(self):
        """e.g. "2 x Phone"."""
        return f"{self.quantity} x {self.product.title}"


class WishlistItem(models.Model):
    """A product a user saved for later (the heart button)."""

    user = models.ForeignKey(User, on_delete=models.CASCADE)
    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        """The database itself refuses to save the same heart twice."""

        constraints = [
            models.UniqueConstraint(fields=["user", "product"], name="one_wish_per_product"),
        ]

    def __str__(self):
        """Readable name for the admin."""
        return f"{self.user} wants {self.product}"


class Order(models.Model):
    """What a customer bought in one checkout.

    THE LIFE OF AN ORDER (see core/orders.py for the rules):

        pending ─► confirmed ─► processing ─► shipped ─► delivered
        (vendor     (customer     (vendor
         checks)     pays)         packs)
    """

    STATUS_CHOICES = [
        ("pending", "Awaiting confirmation"),
        ("confirmed", "Confirmed"),
        ("processing", "Processing"),
        ("shipped", "Shipped"),
        ("delivered", "Delivered"),
        ("cancelled", "Cancelled"),
    ]

    customer = models.ForeignKey(User, on_delete=models.CASCADE)
    address = models.CharField(max_length=255)
    phone = models.CharField(max_length=20, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="pending")
    total_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    created_at = models.DateTimeField(default=timezone.now, editable=False)

    def __str__(self):
        """e.g. "Order #5 - jane"."""
        return f"Order #{self.id} - {self.customer.username}"


class OrderItem(models.Model):
    """One product inside an order.

    One order can hold items from SEVERAL vendors, and every vendor confirms and
    ships only their own items. That is why each item has its own status.
    """

    STATUS_CHOICES = Order.STATUS_CHOICES

    order = models.ForeignKey(Order, on_delete=models.CASCADE)
    product = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True)
    vendor = models.ForeignKey(Vendor, on_delete=models.SET_NULL, null=True)
    quantity = models.PositiveIntegerField(default=1)
    price = models.DecimalField(max_digits=10, decimal_places=2)  # price on the day of purchase
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="pending")

    def __str__(self):
        """e.g. "2 x Phone"."""
        return f"{self.quantity} x {self.product}"


class Payment(models.Model):
    """The money side of an order. It is separate from delivery on purpose."""

    METHOD_CHOICES = [
        # Card and mobile money gateways are not connected. Add them here when they are.
        ("paypal", "PayPal"),
        ("cash", "Cash on Delivery"),
    ]
    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("paid", "Paid"),
        ("failed", "Failed"),
        ("refunded", "Refunded"),
    ]

    order = models.OneToOneField(Order, on_delete=models.CASCADE)
    method = models.CharField(max_length=15, choices=METHOD_CHOICES)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="pending")
    transaction_id = models.CharField(max_length=100, blank=True)  # PayPal's reference

    def __str__(self):
        """Readable name for the admin."""
        return f"Payment for Order #{self.order.id} - {self.status}"


class Review(models.Model):
    """A star rating and comment. Only people who received the product may write one."""

    RATING_CHOICES = [(1, "1"), (2, "2"), (3, "3"), (4, "4"), (5, "5")]

    product = models.ForeignKey(Product, on_delete=models.CASCADE)
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    rating = models.PositiveSmallIntegerField(choices=RATING_CHOICES, default=5)
    comment = models.TextField(blank=True)

    def __str__(self):
        """e.g. "Phone - 5/5"."""
        return f"{self.product.title} - {self.rating}/5"

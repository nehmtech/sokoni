// One product in a grid: picture, price, rating and the wishlist heart.
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useWishlist } from "../context/WishlistContext";
import { formatPrice } from "../utils";
import Icon from "./Icon";

export function HeartButton({ productId, className = "" }) {
  const { user } = useAuth();
  const { has, toggle } = useWishlist();
  const toast = useToast();
  const navigate = useNavigate();
  const saved = has(productId);

  async function handleClick(e) {
    e.preventDefault(); // the card around us is a link
    if (!user) {
      navigate("/login");
      return;
    }
    try {
      toast((await toggle(productId)) ? "Saved to your wishlist" : "Removed from your wishlist");
    } catch (err) {
      toast(err.message, "error");
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={saved}
      aria-label={saved ? "Remove from wishlist" : "Save to wishlist"}
      className={`flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/90 shadow transition hover:scale-110 ${
        saved ? "text-rose-600" : "text-stone-500"
      } ${className}`}
    >
      <Icon name="heart" className={`h-5 w-5 ${saved ? "fill-current" : ""}`} />
    </button>
  );
}

function ProductCard({ product }) {
  const soldOut = product.stock === 0;

  return (
    <div className="card group relative flex flex-col overflow-hidden transition hover:-translate-y-1 hover:shadow-xl">
      <HeartButton productId={product.id} className="absolute right-3 top-3 z-10" />
      <Link to={`/products/${product.slug}`} className="flex flex-1 flex-col">
        <div className="relative aspect-[4/3] overflow-hidden bg-stone-100">
          {product.image ? (
            <img
              src={product.image}
              alt={product.title}
              loading="lazy"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-stone-400">No image</div>
          )}
          {soldOut && (
            <span className="absolute left-3 top-3 rounded-full bg-stone-900 px-2.5 py-1 text-xs font-semibold text-white">
              Sold out
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-1 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
            {product.category_name ?? "General"}
          </p>
          <h3 className="line-clamp-2 font-semibold text-stone-900">{product.title}</h3>
          <p className="text-xs text-stone-500">by {product.vendor_name}</p>
          <p className="text-xs text-stone-500">
            <span className="text-amber-500">★</span>{" "}
            {product.review_count ? `${product.avg_rating} (${product.review_count})` : "No reviews yet"}
          </p>
          <div className="mt-auto flex items-center justify-between pt-3">
            <span className="text-lg font-bold text-stone-900">{formatPrice(product.price)}</span>
            {!soldOut && product.stock <= 5 && (
              <span className="text-xs font-semibold text-amber-600">Only {product.stock} left</span>
            )}
          </div>
        </div>
      </Link>
    </div>
  );
}

export default ProductCard;

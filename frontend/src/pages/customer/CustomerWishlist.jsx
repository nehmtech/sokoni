// WISHLIST: the products saved with the heart button.
import { Link } from "react-router-dom";
import PageTitle from "../../components/PageTitle";
import ProductCard from "../../components/ProductCard";
import { Empty } from "../../components/Status";
import { useWishlist } from "../../context/WishlistContext";

function CustomerWishlist() {
  const { items } = useWishlist();
  return (
    <>
      <PageTitle title="My wishlist" subtitle="Saved for later. Click the heart to remove." />
      {items.length === 0 ? (
        <Empty title="Nothing saved yet">
          <Link to="/" className="btn">Browse products</Link>
        </Empty>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => <ProductCard key={item.id} product={item.product} />)}
        </div>
      )}
    </>
  );
}

export default CustomerWishlist;

// WISHLIST: which products the logged-in user saved. Shared so that every
// heart button on every page agrees.
import { createContext, useContext, useEffect, useState } from "react";
import { addToWishlist, getWishlist, removeFromWishlist } from "../api";
import { asList } from "../utils";
import { useAuth } from "./AuthContext";

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);

  // load on login, empty on logout
  useEffect(() => {
    if (!user) {
      setItems([]);
      return;
    }
    getWishlist().then((data) => setItems(asList(data))).catch(() => setItems([]));
  }, [user]);

  const has = (productId) => items.some((item) => item.product.id === productId);

  async function toggle(productId) {
    if (has(productId)) {
      await removeFromWishlist(productId);
      setItems((list) => list.filter((item) => item.product.id !== productId));
      return false;
    }
    const item = await addToWishlist(productId);
    setItems((list) => [item, ...list]);
    return true;
  }

  return <WishlistContext.Provider value={{ items, has, toggle }}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  return useContext(WishlistContext);
}

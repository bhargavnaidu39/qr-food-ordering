import { createContext, useContext, useState, useCallback } from 'react';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  // cart is keyed by menuItemId so adding the same item twice just bumps qty
  const [cart, setCart] = useState({}); // { [menuItemId]: { item, quantity, notes } }

  const addItem = useCallback((item, quantity = 1, notes = '') => {
    setCart((prev) => {
      const existing = prev[item.id];
      return {
        ...prev,
        [item.id]: {
          item,
          quantity: (existing?.quantity || 0) + quantity,
          notes: notes || existing?.notes || '',
        },
      };
    });
  }, []);

  const updateQuantity = useCallback((itemId, quantity) => {
    setCart((prev) => {
      if (quantity <= 0) {
        const { [itemId]: _, ...rest } = prev;
        return rest;
      }
      return { ...prev, [itemId]: { ...prev[itemId], quantity } };
    });
  }, []);

  const clearCart = useCallback(() => setCart({}), []);

  const cartItems = Object.values(cart);
  const totalAmount = cartItems.reduce(
    (sum, { item, quantity }) => sum + parseFloat(item.price) * quantity,
    0
  );
  const itemCount = cartItems.reduce((sum, { quantity }) => sum + quantity, 0);

  return (
    <CartContext.Provider
      value={{ cart, cartItems, addItem, updateQuantity, clearCart, totalAmount, itemCount }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within a CartProvider');
  return ctx;
}

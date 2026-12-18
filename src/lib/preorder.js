/* Pre-order stage. While `on`, every price is shown as a list price (the real price + `discount`)
   struck through, next to the real price, and checkout is worded as a pre-order. The amount charged
   never changes: priceOf() is the pre-order price, the server recomputes it as before.
   Turn `on` off when sales open (sale date is in the locale copy: preorder.*). */
export const PREORDER = { on: false, discount: 1000 };

export const listPrice = price => PREORDER.on ? price + PREORDER.discount : price;

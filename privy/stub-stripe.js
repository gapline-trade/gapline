// Card on-ramp is not used by Gapline; this stands in for the optional @stripe/stripe-js package.
export const loadStripe = () => Promise.reject(new Error('Card on-ramp is not available on Gapline'));

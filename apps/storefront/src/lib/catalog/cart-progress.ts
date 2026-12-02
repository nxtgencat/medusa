/**
 * Free-delivery progress for the cart and the drawer. Pure so both a server
 * page and a client island can use it.
 */
export const freeDeliveryProgress = (
  subtotalPaise: number,
  thresholdPaise: number
) => {
  const remaining = Math.max(0, thresholdPaise - subtotalPaise)
  return {
    remaining,
    progress: Math.min(100, ((thresholdPaise - remaining) / thresholdPaise) * 100),
    unlocked: remaining === 0,
  }
}

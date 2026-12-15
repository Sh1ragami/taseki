import React from "react";

export type ShopItemKey = "COFFEE" | "ENERGY_DRINK" | "PIZZA" | "BANANA";

interface ShopItemVisualProps {
  itemKey: ShopItemKey;
  size?: number;
}

const ITEM_IMAGE_MAP: Record<ShopItemKey, string> = {
  COFFEE: "/ui/item-coffee.jpg",
  ENERGY_DRINK: "/ui/item-energy.jpg",
  PIZZA: "/ui/item-pizza.jpg",
  BANANA: "/ui/item-banana.jpg",
};

/**
 * Renders cohesive PS1/PS2 JRPG pre-rendered low-poly 3D item art for all 4 shop items.
 */
export const ShopItemVisual: React.FC<ShopItemVisualProps> = ({
  itemKey,
  size = 176,
}) => {
  return (
    <img
      src={ITEM_IMAGE_MAP[itemKey]}
      alt={itemKey}
      style={{ width: size, height: size }}
      className="object-cover select-none pointer-events-none"
    />
  );
};

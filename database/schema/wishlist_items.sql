-- Wishlist Items
CREATE TABLE wishlist_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    wishlist_id UUID NOT NULL REFERENCES wishlists(id) ON DELETE CASCADE,
    part_id VARCHAR(255),
    priority VARCHAR(50),
    notes TEXT,
    target_price DECIMAL,
    quantity_needed INT,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_wishlist_id (wishlist_id),
    INDEX idx_part_id (part_id)
);
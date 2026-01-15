-- Initialize database for 2026 Parts Business Finder Search

-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Parts table
CREATE TABLE IF NOT EXISTS parts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    part_number VARCHAR(255) NOT NULL UNIQUE,
    name VARCHAR(500) NOT NULL,
    description TEXT,
    category VARCHAR(255),
    category_hierarchy JSONB,
    specifications JSONB,
    price DECIMAL(10, 2),
    stock_level INTEGER DEFAULT 0,
    manufacturer VARCHAR(255),
    brand VARCHAR(255),
    tags TEXT[],
    images TEXT[],
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    popularity_score FLOAT DEFAULT 0,
    view_count INTEGER DEFAULT 0,
    click_count INTEGER DEFAULT 0,
    rating DECIMAL(3, 2) DEFAULT 0,
    review_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Businesses table
CREATE TABLE IF NOT EXISTS businesses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(500) NOT NULL,
    description TEXT,
    industry VARCHAR(255),
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100) DEFAULT 'USA',
    postal_code VARCHAR(20),
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    rating DECIMAL(3, 2) DEFAULT 0,
    review_count INTEGER DEFAULT 0,
    certified BOOLEAN DEFAULT FALSE,
    certifications TEXT[],
    capabilities TEXT[],
    website VARCHAR(255),
    phone VARCHAR(50),
    email VARCHAR(255),
    established_year INTEGER,
    employee_count INTEGER,
    tags TEXT[],
    popularity_score FLOAT DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Dealers table
CREATE TABLE IF NOT EXISTS dealers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(500) NOT NULL,
    business_id UUID REFERENCES businesses(id) ON DELETE SET NULL,
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100) DEFAULT 'USA',
    postal_code VARCHAR(20),
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    parts_carried TEXT[],
    brands_carried TEXT[],
    certifications TEXT[],
    rating DECIMAL(3, 2) DEFAULT 0,
    review_count INTEGER DEFAULT 0,
    inventory_count INTEGER DEFAULT 0,
    is_primary_dealer BOOLEAN DEFAULT FALSE,
    website VARCHAR(255),
    phone VARCHAR(50),
    email VARCHAR(255),
    hours JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Documents table
CREATE TABLE IF NOT EXISTS documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(500) NOT NULL,
    content TEXT,
    summary TEXT,
    file_type VARCHAR(50),
    file_size BIGINT,
    language VARCHAR(10) DEFAULT 'en',
    author VARCHAR(255),
    author_id UUID,
    category VARCHAR(255),
    tags TEXT[],
    access_level VARCHAR(50) DEFAULT 'public',
    suggested_roles TEXT[],
    download_count INTEGER DEFAULT 0,
    view_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    published_at TIMESTAMP WITH TIME ZONE,
    is_published BOOLEAN DEFAULT FALSE
);

-- Articles table
CREATE TABLE IF NOT EXISTS articles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(500) NOT NULL,
    body TEXT,
    excerpt TEXT,
    category VARCHAR(255),
    category_hierarchy JSONB,
    tags TEXT[],
    author VARCHAR(255),
    author_id UUID,
    language VARCHAR(10) DEFAULT 'en',
    reading_time INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    published_at TIMESTAMP WITH TIME ZONE,
    is_published BOOLEAN DEFAULT FALSE,
    featured BOOLEAN DEFAULT FALSE,
    view_count INTEGER DEFAULT 0,
    like_count INTEGER DEFAULT 0,
    comment_count INTEGER DEFAULT 0,
    share_count INTEGER DEFAULT 0,
    popularity_score FLOAT DEFAULT 0
);

-- Create indexes for better performance
CREATE INDEX idx_parts_category ON parts(category);
CREATE INDEX idx_parts_manufacturer ON parts(manufacturer);
CREATE INDEX idx_parts_tags ON parts USING GIN(tags);
CREATE INDEX idx_parts_price ON parts(price);
CREATE INDEX idx_parts_location ON parts USING GIST(point(longitude, latitude));
CREATE INDEX idx_parts_created_at ON parts(created_at DESC);

CREATE INDEX idx_businesses_industry ON businesses(industry);
CREATE INDEX idx_businesses_tags ON businesses USING GIN(tags);
CREATE INDEX idx_businesses_location ON businesses USING GIST(point(longitude, latitude));
CREATE INDEX idx_businesses_rating ON businesses(rating DESC);
CREATE INDEX idx_businesses_created_at ON businesses(created_at DESC);

CREATE INDEX idx_dealers_parts ON dealers USING GIN(parts_carried);
CREATE INDEX idx_dealers_brands ON dealers USING GIN(brands_carried);
CREATE INDEX idx_dealers_location ON dealers USING GIST(point(longitude, latitude));
CREATE INDEX idx_dealers_rating ON dealers(rating DESC);

CREATE INDEX idx_documents_category ON documents(category);
CREATE INDEX idx_documents_tags ON documents USING GIN(tags);
CREATE INDEX idx_documents_access_level ON documents(access_level);
CREATE INDEX idx_documents_published_at ON documents(published_at DESC);

CREATE INDEX idx_articles_category ON articles(category);
CREATE INDEX idx_articles_tags ON articles USING GIN(tags);
CREATE INDEX idx_articles_published_at ON articles(published_at DESC);
CREATE INDEX idx_articles_featured ON articles(featured) WHERE featured = TRUE;

-- Enable logical replication
ALTER TABLE parts REPLICA IDENTITY FULL;
ALTER TABLE businesses REPLICA IDENTITY FULL;
ALTER TABLE dealers REPLICA IDENTITY FULL;
ALTER TABLE documents REPLICA IDENTITY FULL;
ALTER TABLE articles REPLICA IDENTITY FULL;

-- Grant permissions (adjust as needed)
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO postgres;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO postgres;

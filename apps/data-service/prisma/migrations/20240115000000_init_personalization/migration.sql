-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'customer',
    "emailVerified" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "lastLoginAt" TIMESTAMP(3),

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "firstName" TEXT,
    "lastName" TEXT,
    "phone" TEXT,
    "dateOfBirth" TIMESTAMP(3),
    "location" JSONB,
    "timezone" TEXT,
    "language" TEXT NOT NULL DEFAULT 'en',
    "avatarUrl" TEXT,
    "bio" TEXT,
    "loyaltyTier" TEXT NOT NULL DEFAULT 'standard',
    "lifetimeSpend" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalOrders" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserPreferences" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "emailNotifications" BOOLEAN NOT NULL DEFAULT true,
    "smsNotifications" BOOLEAN NOT NULL DEFAULT false,
    "pushNotifications" BOOLEAN NOT NULL DEFAULT true,
    "marketingEmails" BOOLEAN NOT NULL DEFAULT true,
    "priceAlerts" BOOLEAN NOT NULL DEFAULT true,
    "newsletterSubscribed" BOOLEAN NOT NULL DEFAULT false,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "measurementUnit" TEXT NOT NULL DEFAULT 'imperial',
    "theme" TEXT NOT NULL DEFAULT 'auto',
    "searchHistory" BOOLEAN NOT NULL DEFAULT true,
    "personalization" TEXT NOT NULL DEFAULT 'full',
    "dataSharing" BOOLEAN NOT NULL DEFAULT false,
    "favoriteCategories" TEXT[],
    "priceRangePreference" JSONB,
    "brandPreferences" TEXT[],
    "shippingPreferences" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserPreferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VehicleInfo" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "make" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "trim" TEXT,
    "vin" TEXT,
    "engineType" TEXT,
    "transmission" TEXT,
    "mileage" INTEGER,
    "color" TEXT,
    "purchaseDate" TIMESTAMP(3),
    "nickname" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "VehicleInfo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserInteraction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "interactionType" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "metadata" JSONB,
    "sessionId" TEXT,
    "deviceType" TEXT,
    "duration" INTEGER,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserInteraction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Recommendation" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "recommendationType" TEXT NOT NULL,
    "itemType" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "reason" TEXT,
    "metadata" JSONB,
    "viewed" BOOLEAN NOT NULL DEFAULT false,
    "clicked" BOOLEAN NOT NULL DEFAULT false,
    "converted" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Recommendation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserSegment" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "segmentType" TEXT NOT NULL,
    "rules" JSONB NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserSegment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserSegmentMembership" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "segmentId" TEXT NOT NULL,
    "score" DOUBLE PRECISION,
    "memberSince" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastEvaluated" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserSegmentMembership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContentPersonalizationRule" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "ruleType" TEXT NOT NULL,
    "conditions" JSONB NOT NULL,
    "actions" JSONB NOT NULL,
    "targetSegments" TEXT[],
    "priority" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContentPersonalizationRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContentTestingVariant" (
    "id" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "variantName" TEXT NOT NULL,
    "variantContent" JSONB NOT NULL,
    "description" TEXT,
    "trafficAllocation" DOUBLE PRECISION NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "metrics" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContentTestingVariant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonalizedContent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "contextData" JSONB NOT NULL,
    "personalizedLayout" JSONB NOT NULL,
    "appliedRules" TEXT[],
    "appliedSegments" TEXT[],
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "viewedAt" TIMESTAMP(3),
    "interactedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PersonalizedContent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonalizationMetric" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "segmentId" TEXT,
    "ruleId" TEXT,
    "variantId" TEXT,
    "metric" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PersonalizationMetric_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContentTheme" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "colorScheme" JSONB NOT NULL,
    "typography" JSONB NOT NULL,
    "layout" JSONB NOT NULL,
    "imagery" JSONB NOT NULL,
    "messaging" JSONB NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContentTheme_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PersonalizedNavigationStructure" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "menuStructure" JSONB NOT NULL,
    "hiddenItems" TEXT[],
    "promotedItems" TEXT[],
    "customLabels" JSONB NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PersonalizedNavigationStructure_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "User_email_idx" ON "User"("email");
CREATE INDEX "User_role_idx" ON "User"("role");
CREATE INDEX "User_createdAt_idx" ON "User"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "UserProfile_userId_key" ON "UserProfile"("userId");
CREATE INDEX "UserProfile_userId_idx" ON "UserProfile"("userId");
CREATE INDEX "UserProfile_loyaltyTier_idx" ON "UserProfile"("loyaltyTier");

-- CreateIndex
CREATE UNIQUE INDEX "UserPreferences_userId_key" ON "UserPreferences"("userId");
CREATE INDEX "UserPreferences_userId_idx" ON "UserPreferences"("userId");

-- CreateIndex
CREATE INDEX "VehicleInfo_userId_idx" ON "VehicleInfo"("userId");
CREATE INDEX "VehicleInfo_make_model_year_idx" ON "VehicleInfo"("make", "model", "year");

-- CreateIndex
CREATE INDEX "UserInteraction_userId_idx" ON "UserInteraction"("userId");
CREATE INDEX "UserInteraction_interactionType_idx" ON "UserInteraction"("interactionType");
CREATE INDEX "UserInteraction_entityType_entityId_idx" ON "UserInteraction"("entityType", "entityId");
CREATE INDEX "UserInteraction_timestamp_idx" ON "UserInteraction"("timestamp");
CREATE INDEX "UserInteraction_sessionId_idx" ON "UserInteraction"("sessionId");

-- CreateIndex
CREATE INDEX "Recommendation_userId_idx" ON "Recommendation"("userId");
CREATE INDEX "Recommendation_recommendationType_idx" ON "Recommendation"("recommendationType");
CREATE INDEX "Recommendation_expiresAt_idx" ON "Recommendation"("expiresAt");
CREATE INDEX "Recommendation_createdAt_idx" ON "Recommendation"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "UserSegment_name_key" ON "UserSegment"("name");
CREATE INDEX "UserSegment_segmentType_idx" ON "UserSegment"("segmentType");
CREATE INDEX "UserSegment_active_idx" ON "UserSegment"("active");

-- CreateIndex
CREATE UNIQUE INDEX "UserSegmentMembership_userId_segmentId_key" ON "UserSegmentMembership"("userId", "segmentId");
CREATE INDEX "UserSegmentMembership_userId_idx" ON "UserSegmentMembership"("userId");
CREATE INDEX "UserSegmentMembership_segmentId_idx" ON "UserSegmentMembership"("segmentId");
CREATE INDEX "UserSegmentMembership_lastEvaluated_idx" ON "UserSegmentMembership"("lastEvaluated");

-- CreateIndex
CREATE INDEX "ContentPersonalizationRule_active_idx" ON "ContentPersonalizationRule"("active");
CREATE INDEX "ContentPersonalizationRule_priority_idx" ON "ContentPersonalizationRule"("priority");
CREATE INDEX "ContentPersonalizationRule_targetSegments_idx" ON "ContentPersonalizationRule"("targetSegments");
CREATE INDEX "ContentPersonalizationRule_startDate_idx" ON "ContentPersonalizationRule"("startDate");
CREATE INDEX "ContentPersonalizationRule_endDate_idx" ON "ContentPersonalizationRule"("endDate");

-- CreateIndex
CREATE INDEX "ContentTestingVariant_ruleId_idx" ON "ContentTestingVariant"("ruleId");
CREATE INDEX "ContentTestingVariant_active_idx" ON "ContentTestingVariant"("active");

-- CreateIndex
CREATE INDEX "PersonalizedContent_userId_idx" ON "PersonalizedContent"("userId");
CREATE INDEX "PersonalizedContent_contentType_idx" ON "PersonalizedContent"("contentType");
CREATE INDEX "PersonalizedContent_expiresAt_idx" ON "PersonalizedContent"("expiresAt");
CREATE INDEX "PersonalizedContent_createdAt_idx" ON "PersonalizedContent"("createdAt");

-- CreateIndex
CREATE INDEX "PersonalizationMetric_userId_idx" ON "PersonalizationMetric"("userId");
CREATE INDEX "PersonalizationMetric_contentType_idx" ON "PersonalizationMetric"("contentType");
CREATE INDEX "PersonalizationMetric_timestamp_idx" ON "PersonalizationMetric"("timestamp");
CREATE INDEX "PersonalizationMetric_metric_idx" ON "PersonalizationMetric"("metric");
CREATE INDEX "PersonalizationMetric_segmentId_idx" ON "PersonalizationMetric"("segmentId");
CREATE INDEX "PersonalizationMetric_ruleId_idx" ON "PersonalizationMetric"("ruleId");
CREATE INDEX "PersonalizationMetric_variantId_idx" ON "PersonalizationMetric"("variantId");

-- CreateIndex
CREATE UNIQUE INDEX "ContentTheme_name_key" ON "ContentTheme"("name");
CREATE INDEX "ContentTheme_active_idx" ON "ContentTheme"("active");

-- CreateIndex
CREATE INDEX "PersonalizedNavigationStructure_userId_idx" ON "PersonalizedNavigationStructure"("userId");
CREATE INDEX "PersonalizedNavigationStructure_expiresAt_idx" ON "PersonalizedNavigationStructure"("expiresAt");

-- AddForeignKey
ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserPreferences" ADD CONSTRAINT "UserPreferences_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VehicleInfo" ADD CONSTRAINT "VehicleInfo_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserInteraction" ADD CONSTRAINT "UserInteraction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Recommendation" ADD CONSTRAINT "Recommendation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserSegmentMembership" ADD CONSTRAINT "UserSegmentMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserSegmentMembership" ADD CONSTRAINT "UserSegmentMembership_segmentId_fkey" FOREIGN KEY ("segmentId") REFERENCES "UserSegment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContentTestingVariant" ADD CONSTRAINT "ContentTestingVariant_ruleId_fkey" FOREIGN KEY ("ruleId") REFERENCES "ContentPersonalizationRule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalizedContent" ADD CONSTRAINT "PersonalizedContent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalizationMetric" ADD CONSTRAINT "PersonalizationMetric_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PersonalizedNavigationStructure" ADD CONSTRAINT "PersonalizedNavigationStructure_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

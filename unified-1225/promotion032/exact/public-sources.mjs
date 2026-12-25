// Same existing public sources, no new dataset or identity rewriting.
import{INFLUENCER_SOURCE_ROWS as sourceRows}from'../../influencers032/rooms/influencer-accounts.mjs';
import{SOURCE_MASKED_NAMES as maskedNames}from'../../influencers032/rooms/influencer-masked-names.mjs';
import{VERIFIED_PUBLIC_PROFILES as verifiedProfiles}from'../../influencers032/rooms/influencer-public-profiles.mjs';
import{CAPTURE_PROFILE_DETAILS as captureDetails}from'../../influencers032/rooms/influencer-capture-details.mjs';
import{PUBLIC_PROFILE_PHOTOS as photoProfiles}from'../../influencers032/rooms/influencer-photo-only.mjs';
export const publicSources=Object.freeze({sourceRows,maskedNames,verifiedProfiles,captureDetails,photoProfiles});

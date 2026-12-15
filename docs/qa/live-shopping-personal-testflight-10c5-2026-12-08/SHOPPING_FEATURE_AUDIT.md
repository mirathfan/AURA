# Shopping feature audit

Build 11 contained shopping strings but the visual-search export in its archived Expo input returned false. Build 12 returns true. The staging EAS profile and local release environment also enable live product search, stylist shopping and the AURA agent. Affiliate enrollment remains unchanged. No Home redesign, AuraCard layout change or production OTA was made.

The initial staging package explicitly disabled the catalog. The former daily counter could reset and did not cover every direct fetch. The new controls check outbound catalog requests even for direct safeFetch callers. The public CDN exception permits only HTTPS image GETs without credentials, redirects, request bodies or custom transports. The first live searches exposed an overly broad network guard which rejected these images. The corrected deployment returned usable products.

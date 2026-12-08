/** One shared evidence engine serves Insights, the stylist and shopping adapters. */
export { analyzeWardrobe as buildWardrobeInsights, clearWardrobeAnalysisCache } from '../../shared/wardrobeAnalysis';
export type { WardrobeAnalysis as WardrobeInsights, WardrobeGapInsight } from '../../shared/wardrobeAnalysis';

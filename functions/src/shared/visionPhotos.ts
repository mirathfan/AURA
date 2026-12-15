// Keep the validated primary view first for garment recognition. For a single
// upload the other two slots can otherwise be filled by crops of the same photo,
// leaving the retail screenshot (and its price) outside the vision request.
export function visionPhotos(validated: string[], original?: string | null) {
  const selected = validated.slice(0, 3);
  if (original && validated.includes(original) && !selected.includes(original)) {
    selected[2] = original;
  }
  return selected;
}

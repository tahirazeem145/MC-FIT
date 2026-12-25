export type BillCreatorCategory = "owner" | "trainer" | "legacy";
export type BillCreatorFilter = "all" | BillCreatorCategory;

export interface BillCreatorInput {
  created_by?: string | null;
  created_by_role?: string | null;
  created_by_name?: string | null;
  snapshot?: {
    created_by_role?: string | null;
    created_by_name?: string | null;
    collected_by?: string | null;
  } | null;
}

export interface BillCreatorDisplay {
  category: BillCreatorCategory;
  label: string;
  roleLabel: string;
  creatorName: string | null;
}

/**
 * Resolves a consistent display representation for a bill's creator.
 * Historical bills with no recorded creator role are strictly marked as Legacy.
 */
export function resolveBillCreatorDisplay(
  input: BillCreatorInput
): BillCreatorDisplay {
  const rawRole =
    input.created_by_role ?? input.snapshot?.created_by_role ?? null;
  const rawName = (
    input.created_by_name ??
    input.snapshot?.created_by_name ??
    ""
  ).trim();

  if (rawRole === "owner") {
    return {
      category: "owner",
      label: "Owner",
      roleLabel: "Owner",
      creatorName: rawName || "Owner",
    };
  }

  if (rawRole === "trainer") {
    return {
      category: "trainer",
      label: rawName ? `Trainer · ${rawName}` : "Trainer",
      roleLabel: "Trainer",
      creatorName: rawName || "Trainer",
    };
  }

  return {
    category: "legacy",
    label: "Legacy",
    roleLabel: "Legacy / Not recorded",
    creatorName: null,
  };
}

export function matchesBillCreatorFilter(
  input: BillCreatorInput,
  filter: BillCreatorFilter
): boolean {
  if (filter === "all") return true;
  return resolveBillCreatorDisplay(input).category === filter;
}

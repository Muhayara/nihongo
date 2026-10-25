import { createContext, useContext } from "react";
import type { Dataset } from "./load";

export const DataContext = createContext<Dataset | null>(null);

/** The loaded dataset. Only used below the loading gate in App, so it is never null there. */
export function useData(): Dataset {
  const data = useContext(DataContext);
  if (!data) throw new Error("useData used outside the dataset gate");
  return data;
}

import { expect, it } from "vitest";
import { readVisualSearch, updateVisualSearch } from "./visualSearchQuery";

it("adds and removes the Fonts filter without changing other conditions",()=>{
  expect(updateVisualSearch("Swiss is:media tag:typography",{kind:"type",value:"font"})).toBe("Swiss tag:typography is:font");
  expect(readVisualSearch("Swiss is:font")?.type).toBe("font");
  expect(updateVisualSearch("Swiss is:font",{kind:"type",value:"all"})).toBe("Swiss");
  expect(readVisualSearch("-is:font")).toBeNull();
});

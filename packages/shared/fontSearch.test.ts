import { expect, it } from "vitest";
import { parseSearchQuery } from "./searchQueryParser";
import { zMatcherSchema } from "./types/search";

it("parses positive and negative font filters",()=>{
  for (const [q,inverse] of [["is:font",false],["-is:font",true],["!is:font",true]] as const) {
    const result=parseSearchQuery(q);
    expect(result).toEqual({result:"full",text:"",matcher:{type:"font",inverse}});
    expect(zMatcherSchema.parse(result.matcher)).toEqual({type:"font",inverse});
  }
});

import { describe, expect, test } from "vitest";
import { allowanceWaitReason } from "./allowanceWaitReason";
const base={weeklyReserve:5,sessionReserve:10,weeklyRemaining:6,sessionRemaining:11,checkedAt:1000};
describe("last allowance observation",()=>{
 test("reports only recent checks at or below either reserve",()=>{
  expect(allowanceWaitReason(base,1000)).toBeNull();
  expect(allowanceWaitReason({...base,weeklyRemaining:5},1000)).toContain("reserve");
  expect(allowanceWaitReason({...base,sessionRemaining:10},1000)).toContain("reserve");
  expect(allowanceWaitReason({...base,weeklyRemaining:4},1000+17*60000)).toBeNull();
  expect(allowanceWaitReason({...base,checkedAt:null},1000)).toBeNull();
  expect(allowanceWaitReason({...base,weeklyRemaining:null,sessionRemaining:null},1000)).toContain("unavailable");
 });
});

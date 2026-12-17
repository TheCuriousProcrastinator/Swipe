import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { ZBookmarkList } from "@karakeep/shared/types/lists";
import { canEditCollectionMembership, CollectionMembershipPill } from "./CollectionMembershipPill";

const collection: ZBookmarkList = { id: "ads", name: "Ads", icon: "📁", swipeIcon: "megaphone:mono", parentId: null, type: "manual", public: false, hasCollaborators: false, userRole: "owner" };
const render = (list = collection, demoMode = false) => renderToStaticMarkup(createElement(CollectionMembershipPill, {list, demoMode, onRemove: vi.fn()}));

describe("collection membership pill", () => {
  it("retains the collection link and icon, with a separate accessible remove button", () => {
    const html = render();
    expect(html).toContain('href="/dashboard/lists/ads"');
    expect(html).toContain('data-swipe-collection-icon="megaphone"');
    expect(html).toMatch(/<\/a><button[^>]*type="button"[^>]*aria-label="Remove from Ads"/);
    expect(html).not.toMatch(/<a[^>]*>[^]*<button[^]*<\/a>/);
  });
  it("allows manual owner and editor memberships only", () => {
    expect(canEditCollectionMembership(collection,false)).toBe(true);
    expect(canEditCollectionMembership({...collection,userRole:"editor"},false)).toBe(true);
    for (const list of [{...collection,userRole:"viewer" as const},{...collection,userRole:"public" as const},{...collection,type:"smart" as const}]) {
      expect(canEditCollectionMembership(list,false)).toBe(false);
      expect(render(list)).not.toContain("<button");
    }
    expect(render(collection,true)).not.toContain("<button");
  });
});

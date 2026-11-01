import { act, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { WorldCoverImage, WorldCoverLoaderContext, useWorldCoverUrl } from "../../src/components/WorldCover";

it("ignores an old cover result after the world changes", async () => {
  let finish: (url: string) => void = () => {};
  const loader = vi.fn().mockImplementationOnce(() => new Promise<string>(resolve => { finish = resolve; }))
    .mockResolvedValueOnce("blob:current");
  const view = render(<WorldCoverLoaderContext.Provider value={loader}><WorldCoverImage world={{ id: "old", cover_image_updated_at: "1" }} className="cover">World</WorldCoverImage></WorldCoverLoaderContext.Provider>);
  view.rerender(<WorldCoverLoaderContext.Provider value={loader}><WorldCoverImage world={{ id: "new", cover_image_updated_at: "2" }} className="cover">World</WorldCoverImage></WorldCoverLoaderContext.Provider>);
  await waitFor(() => expect(screen.getByText("World")).toHaveStyle({ backgroundImage: 'url("blob:current")' }));
  await act(async () => finish("blob:stale"));
  expect(screen.getByText("World")).toHaveStyle({ backgroundImage: 'url("blob:current")' });
});

it("shows a placeholder after a load error or absent world", async () => {
  const loader = vi.fn().mockRejectedValue(new Error("Not found"));
  function Probe({ world }: { world?: { id: string; cover_image_updated_at: string } }) {
    return <output data-testid="url">{useWorldCoverUrl(world)}</output>;
  }
  const view = render(<WorldCoverLoaderContext.Provider value={loader}><Probe world={{ id: "w1", cover_image_updated_at: "1" }}/></WorldCoverLoaderContext.Provider>);
  await act(async () => {});
  expect(screen.getByTestId("url")).toBeEmptyDOMElement();
  view.rerender(<WorldCoverLoaderContext.Provider value={loader}><Probe/></WorldCoverLoaderContext.Provider>);
  expect(screen.getByTestId("url")).toBeEmptyDOMElement();
  expect(loader).toHaveBeenCalledOnce();
});

it("does not change state when a failed cover request finishes after unmount", async () => {
  let fail: (error: Error) => void = () => {};
  const loader = vi.fn(() => new Promise<string>((_resolve, reject) => { fail = reject; }));
  const view = render(<WorldCoverLoaderContext.Provider value={loader}><WorldCoverImage world={{ id: "w1", cover_image_updated_at: "1" }} className="cover"/></WorldCoverLoaderContext.Provider>);
  view.unmount();
  await act(async () => fail(new Error("Offline")));
  expect(loader).toHaveBeenCalledOnce();
});

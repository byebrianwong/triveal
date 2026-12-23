import { describe, expect, it } from "vitest";
import { pictureFit, printSize, type Picture } from "./picture";

const picture = (width: number, height: number): Picture => ({
  src: "x.jpg",
  width,
  height,
  alt: "",
  credit: "",
  creditUrl: "",
});

const SPACE = { width: 300, height: 200 };

describe("printSize", () => {
  it("takes the picture's shape and stays inside the space", () => {
    expect(printSize(picture(600, 400), SPACE)).toEqual({ width: 300, height: 200 });
    expect(printSize(picture(800, 400), SPACE)).toEqual({ width: 300, height: 150 });
    expect(printSize(picture(800, 900), SPACE).height).toBe(200);
  });

  it("never gets thinner than half the space", () => {
    expect(printSize(picture(100, 1000), SPACE)).toEqual({ width: 150, height: 200 });
    expect(printSize(picture(2000, 100), SPACE)).toEqual({ width: 300, height: 100 });
  });
});

describe("pictureFit", () => {
  it("crops an ordinary picture and shows a wordmark whole", () => {
    expect(pictureFit(picture(640, 891), 1).objectFit).toBe("cover");
    expect(pictureFit(picture(1200, 200), 1).objectFit).toBe("contain");
  });
});

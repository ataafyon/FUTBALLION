import { describe, expect, it } from "vitest";
import { STARTING_ATTRIBUTES } from "@futballion/shared";
import { marketValue, squadValue, suggestedStartPrice } from "./index";

const player = {
  age: 22,
  attributes: STARTING_ATTRIBUTES,
  position: "MF",
  contractYears: 3,
} as const;

describe("marketValue", () => {
  it("21–27 yaş aralığında zirveye ulaşır ve 31 yaşından itibaren düşer", () => {
    const valueAtAge = (age: number) => marketValue({ ...player, age });
    const peak = valueAtAge(22);

    expect(valueAtAge(21)).toBe(peak);
    expect(valueAtAge(27)).toBe(peak);
    expect(peak).toBeGreaterThan(valueAtAge(20));
    expect(peak).toBeGreaterThan(valueAtAge(33));
    expect(valueAtAge(30)).toBeGreaterThan(valueAtAge(31));
    expect(valueAtAge(31)).toBeGreaterThan(valueAtAge(33));
  });

  it("genel güç arttıkça daha büyük değer artışı sağlar", () => {
    const valueWithPassing = (passing: number) => marketValue({
      ...player,
      attributes: { ...player.attributes, passing },
    });
    const firstIncrease = valueWithPassing(70) - valueWithPassing(50);
    const secondIncrease = valueWithPassing(90) - valueWithPassing(70);

    expect(firstIncrease).toBeGreaterThan(0);
    expect(secondIncrease).toBeGreaterThan(firstIncrease);
  });

  it("aynı genel güçte mevkiye göre farklı değer hesaplar", () => {
    expect(marketValue({ ...player, position: "FW" })).toBeGreaterThan(
      marketValue({ ...player, position: "GK" }),
    );
  });

  it("bir yıldan kısa sözleşmelerde kalan süre azaldıkça değeri düşürür", () => {
    const valueWithContract = (contractYears: number) => marketValue({ ...player, contractYears });

    expect(valueWithContract(1)).toBe(valueWithContract(3));
    expect(valueWithContract(1)).toBeGreaterThan(valueWithContract(0.5));
    expect(valueWithContract(0.5)).toBeGreaterThan(valueWithContract(0));
    expect(valueWithContract(-1)).toBe(valueWithContract(0));
  });
});

it("kadro değerini oyuncu değerlerini toplayarak hesaplar", () => {
  const olderPlayer = { ...player, age: 33 };

  expect(squadValue([])).toBe(0);
  expect(squadValue([player, olderPlayer])).toBe(marketValue(player) + marketValue(olderPlayer));
});

it("başlangıç fiyatını piyasa değerinin yüzde 75'i olarak yuvarlar", () => {
  const auctionPlayer = { ...player, contractYears: 0.3333 };

  expect(suggestedStartPrice(auctionPlayer)).toBe(Math.round(marketValue(auctionPlayer) * 0.75));
});

describe("bozuk sözleşme süresi", () => {
  it("sayı olmayan sözleşme süresi bitmiş sözleşme sayılır, kadro değeri sayı kalır", () => {
    const broken = { ...player, contractYears: Number.NaN };
    expect(marketValue(broken)).toBe(marketValue({ ...player, contractYears: 0 }));
    expect(Number.isFinite(squadValue([player, broken]))).toBe(true);
    expect(Number.isFinite(suggestedStartPrice(broken))).toBe(true);
  });
});

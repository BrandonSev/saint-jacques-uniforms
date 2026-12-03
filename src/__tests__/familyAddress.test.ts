import { describe, expect, it } from "vitest";
import { buildDeliveryAddresses, pickBillingAddress } from "@/lib/familyAddress";

const civ = (c?: string | null) => c ?? "";
const profile = { civilite: "M.", prenom: "Jean", nom: "Test", adresse: "1 ancienne rue", code_postal: "40100", ville: "Dax" };

describe("buildDeliveryAddresses", () => {
  it("ignore l'adresse d'inscription quand un membre a une adresse", () => {
    const parents = [{ id: "a", prenom: "Jean", nom: "Test", adresse: "2 nouvelle rue", code_postal: "40180", ville: "Narrosse" }];
    const res = buildDeliveryAddresses(parents, profile, civ);
    expect(res.map((a) => a.address)).toEqual(["2 nouvelle rue"]);
  });

  it("retombe sur l'adresse d'inscription si la famille n'a aucun membre", () => {
    const res = buildDeliveryAddresses([], profile, civ);
    expect(res.map((a) => a.id)).toEqual(["profile"]);
  });

  it("ne réaffiche pas l'adresse d'inscription quand le membre a effacé la sienne", () => {
    const parents = [{ id: "a", adresse: "", code_postal: "", ville: "" }];
    expect(buildDeliveryAddresses(parents, profile, civ)).toEqual([]);
  });

  it("aucune adresse si ni membre ni profil n'en ont", () => {
    expect(buildDeliveryAddresses([], { ...profile, ville: null }, civ)).toEqual([]);
  });

  it("met en premier le membre « livraison par défaut », avec son adresse alternative", () => {
    const parents = [
      { id: "a", position: 0, adresse: "1 rue A", code_postal: "1", ville: "A" },
      {
        id: "b",
        position: 1,
        is_shipping_default: true,
        adresse: "1 rue B",
        code_postal: "2",
        ville: "B",
        has_alt_shipping: true,
        shipping_adresse: "Bureau",
        shipping_code_postal: "3",
        shipping_ville: "C",
      },
    ];
    const res = buildDeliveryAddresses(parents, null, civ);
    expect(res.map((a) => a.id)).toEqual(["parent-b", "parent-b-alt", "parent-a"]);
  });

  it("dédoublonne les adresses identiques", () => {
    const parents = [
      { id: "a", adresse: "1 rue A", code_postal: "1", ville: "A" },
      { id: "b", adresse: "1 rue a ", code_postal: "1", ville: "A" },
    ];
    expect(buildDeliveryAddresses(parents, null, civ)).toHaveLength(1);
  });
});

describe("pickBillingAddress", () => {
  it("prend le membre principal plutôt que le profil", () => {
    const parents = [
      { id: "b", position: 1, adresse: "1 rue B", code_postal: "2", ville: "B" },
      { id: "a", position: 0, is_primary: true, adresse: "1 rue A", code_postal: "1", ville: "A" },
    ];
    expect(pickBillingAddress(parents, profile)).toEqual({ address: "1 rue A", postal: "1", city: "A" });
  });

  it("retombe sur le profil seulement sans membre, sinon null", () => {
    expect(pickBillingAddress([], profile)?.address).toBe("1 ancienne rue");
    expect(pickBillingAddress([], null)).toBeNull();
    expect(pickBillingAddress([{ id: "a", adresse: null }], profile)).toBeNull();
  });
});

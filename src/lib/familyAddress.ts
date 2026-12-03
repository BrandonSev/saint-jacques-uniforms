/**
 * Adresses d'une famille.
 *
 * Source de vérité : les membres de la famille (table `family_parents`), que la famille modifie
 * sur la page Famille. L'adresse du profil (`profiles`) n'est saisie qu'à l'inscription et n'est
 * jamais mise à jour ensuite : elle ne sert que de repli quand la famille n'a encore aucun membre.
 */

export type AddressFields = {
  adresse?: string | null;
  code_postal?: string | null;
  ville?: string | null;
};

export type ParentAddressSource = AddressFields & {
  id: string;
  role?: string | null;
  civilite?: string | null;
  prenom?: string | null;
  nom?: string | null;
  is_primary?: boolean | null;
  position?: number | null;
  is_shipping_default?: boolean | null;
  has_alt_shipping?: boolean | null;
  shipping_label?: string | null;
  shipping_adresse?: string | null;
  shipping_code_postal?: string | null;
  shipping_ville?: string | null;
};

export type ProfileAddressSource = AddressFields & {
  civilite?: string | null;
  prenom?: string | null;
  nom?: string | null;
};

export type DeliveryAddress = {
  id: string;
  label: string;
  recipient: string;
  address: string;
  postal: string;
  city: string;
};

export type PostalAddress = { address: string; postal: string; city: string };

function isComplete<T extends AddressFields>(a: T): a is T & { adresse: string; code_postal: string; ville: string } {
  return !!a.adresse?.trim() && !!a.code_postal?.trim() && !!a.ville?.trim();
}

function byPosition(a: ParentAddressSource, b: ParentAddressSource) {
  return (a.position ?? 0) - (b.position ?? 0);
}

function recipientOf(p: { civilite?: string | null; prenom?: string | null; nom?: string | null }, formatCivilite: (c: string | null | undefined) => string) {
  return `${formatCivilite(p.civilite)} ${p.prenom ?? ""} ${p.nom ?? ""}`.replace(/\s+/g, " ").trim();
}

/**
 * Adresses de livraison proposées au panier, la première étant sélectionnée par défaut :
 * celles des membres de la famille (le membre « adresse de livraison par défaut » en premier),
 * ou l'adresse du profil si la famille n'a aucun membre. Dédoublonnées par adresse complète.
 */
export function buildDeliveryAddresses(
  parents: ParentAddressSource[],
  profile: ProfileAddressSource | null | undefined,
  formatCivilite: (c: string | null | undefined) => string,
): DeliveryAddress[] {
  const out: DeliveryAddress[] = [];
  const ordered = [...parents].sort(
    (a, b) => Number(!!b.is_shipping_default) - Number(!!a.is_shipping_default) || byPosition(a, b),
  );
  for (const p of ordered) {
    const recipient = recipientOf(p, formatCivilite);
    if (isComplete(p)) {
      out.push({
        id: `parent-${p.id}`,
        label: p.role || "Parent",
        recipient,
        address: p.adresse.trim(),
        postal: p.code_postal.trim(),
        city: p.ville.trim(),
      });
    }
    const alt = { adresse: p.shipping_adresse, code_postal: p.shipping_code_postal, ville: p.shipping_ville };
    if (p.has_alt_shipping && isComplete(alt)) {
      out.push({
        id: `parent-${p.id}-alt`,
        label: p.shipping_label || "Autre adresse",
        recipient,
        address: alt.adresse.trim(),
        postal: alt.code_postal.trim(),
        city: alt.ville.trim(),
      });
    }
  }

  // Repli sur l'adresse d'inscription seulement si la famille n'a encore aucun membre : dès qu'elle
  // gère ses membres sur la page Famille, une adresse qu'elle y a effacée ne doit pas réapparaître.
  if (parents.length === 0 && profile && isComplete(profile)) {
    out.push({
      id: "profile",
      label: "Adresse principale",
      recipient: recipientOf(profile, formatCivilite),
      address: profile.adresse.trim(),
      postal: profile.code_postal.trim(),
      city: profile.ville.trim(),
    });
  }

  const seen = new Set<string>();
  return out.filter((a) => {
    const k = `${a.address}|${a.postal}|${a.city}`.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/**
 * Adresse de facturation de la famille : celle du membre principal (sinon le premier membre
 * ayant une adresse complète), ou celle du profil si la famille n'a aucun membre. null sinon.
 */
export function pickBillingAddress(
  parents: ParentAddressSource[],
  profile: AddressFields | null | undefined,
): PostalAddress | null {
  const ordered = [...parents].sort(
    (a, b) => Number(!!b.is_primary) - Number(!!a.is_primary) || byPosition(a, b),
  );
  // Même règle que pour la livraison : le profil ne sert que si la famille n'a aucun membre.
  const src =
    parents.length > 0 ? ordered.find(isComplete) : profile && isComplete(profile) ? profile : null;
  if (!src || !isComplete(src)) return null;
  return { address: src.adresse.trim(), postal: src.code_postal.trim(), city: src.ville.trim() };
}

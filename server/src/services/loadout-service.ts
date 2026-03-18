import { KNIFE_LOOKUP, KNIFE_NAME_TO_ID } from "../constants/knives";
import type { Loadout } from "../validation/loadout-schemas";
import { LoadoutRepository } from "../repositories/loadout-repository";

type RepositoryLoadout = Awaited<ReturnType<LoadoutRepository["getLoadout"]>>;

function toKnifeId(knifeWeaponName?: string): number {
  return KNIFE_NAME_TO_ID[knifeWeaponName ?? ""] ?? 0;
}

function toKnifeWeaponName(knifeId: number): string | null {
  const weaponName = KNIFE_LOOKUP[knifeId as keyof typeof KNIFE_LOOKUP];
  return weaponName && weaponName !== "weapon_knife" ? weaponName : null;
}

function normalizeLoadout(loadout: RepositoryLoadout): Loadout {
  return {
    teams: {
      T: {
        knifeId: toKnifeId(loadout.teams.T.knifeWeaponName),
        knifePaintId: loadout.teams.T.knifePaintId,
        knifeSeed: loadout.teams.T.knifeSeed,
        knifeStattrak: loadout.teams.T.knifeStattrak,
        agentId: loadout.teams.T.agentId,
        gloveId: loadout.teams.T.gloveId,
        glovePaintId: loadout.teams.T.glovePaintId,
        gloveSeed: loadout.teams.T.gloveSeed,
        weapons: loadout.teams.T.weapons
      },
      CT: {
        knifeId: toKnifeId(loadout.teams.CT.knifeWeaponName),
        knifePaintId: loadout.teams.CT.knifePaintId,
        knifeSeed: loadout.teams.CT.knifeSeed,
        knifeStattrak: loadout.teams.CT.knifeStattrak,
        agentId: loadout.teams.CT.agentId,
        gloveId: loadout.teams.CT.gloveId,
        glovePaintId: loadout.teams.CT.glovePaintId,
        gloveSeed: loadout.teams.CT.gloveSeed,
        weapons: loadout.teams.CT.weapons
      }
    }
  };
}

export class LoadoutService {
  constructor(private readonly loadoutRepository: LoadoutRepository) {}

  async getLoadoutForSteamId(steamId: string): Promise<Loadout> {
    const loadout = await this.loadoutRepository.getLoadout(steamId);
    return normalizeLoadout(loadout);
  }

  async saveLoadoutForSteamId(steamId: string, loadout: Loadout): Promise<void> {
    await this.loadoutRepository.saveLoadout(steamId, loadout, toKnifeWeaponName);
  }
}

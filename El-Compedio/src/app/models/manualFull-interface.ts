import { User } from './user-interface';
import {ManualType} from '../shared/enums/manual-type.enum';
import { Spell } from './spell-interface';
import { Race } from './race-interface';
import { Subrace } from './subrace-interface';
import { Feat } from './feat-interface';
import { Background } from './background-interface';
import { Clase } from './clase-interface';
import { Subclass } from './subclass-interface';
import { Item } from './item-interface';
import { Passive } from './passive-interface';
import { Stat } from './stat-interface';

/**
 * ? El endpoint /Compedium/manuals/full/{manual_code} devuelve cada relación como un ARRAY
 * ? (hasMany en el modelo Manual), por eso ahora cada sección es una lista.
 */
export interface ManualFull {
    manual_code: string,
    name: string,
    description: string,
    system: string,
    manual_type: ManualType,
    is_active : boolean,
    user_id: number | User,
    spells: Spell[],
    races: Race[],
    subraces: Subrace[],
    feats : Feat[],
    backgrounds: Background[],
    classes : Clase[],
    subclasses : Subclass[],
    items : Item[],
    passives : Passive[],
    stats: Stat[],
}

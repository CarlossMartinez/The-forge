import { User } from "./user-interface";

import {ManualType} from '../shared/enums/manual-type.enum';

export interface Manual {
  manual_code: string,
  name: string,
  description: string,
  system: string,
  manual_type: ManualType,
  is_active: boolean,
  // ? El back devuelve el id numérico del usuario, no el objeto entero
  user_id: number | User,
  createdAt?: Date,
  updatedAt?: Date,
}

// * Lo que mando al back cuando creo o edito un manual
export interface ManualPayload {
  manual_code?: string,
  name: string,
  description: string,
  system: string,
  manual_type: ManualType,
  is_active?: boolean,
  user_id?: number,
}

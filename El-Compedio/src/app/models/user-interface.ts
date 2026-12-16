import {Role} from './role-interface';

export interface User {
    id: number;
    github_id: number | null;
    google_id?: string | null;
    username: string;
    email: string;
    image: string;
    role_id: number | Role;
}

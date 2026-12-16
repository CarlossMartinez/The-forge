import { Routes } from '@angular/router';
import { ManualesComponent } from './components/manuales-component/manuales-component';
import { ManualDetailed } from './components/manual-detailed/manual-detailed';
import { Login } from './components/login/login';
import { AuthCallback } from './components/auth-callback/auth-callback';
import { MisManuales } from './components/mis-manuales/mis-manuales';
import { ManualForm } from './components/manual-form/manual-form';
import { ManualEditor } from './components/manual-editor/manual-editor';
import { authGuard } from './guards/auth.guard';

export const routes: Routes = [
  // * Públicas: El Compendio de siempre
  { path: '', component: ManualesComponent },
  { path:'manual/:manual_code', component: ManualDetailed },

  // * Login
  { path: 'login', component: Login },
  { path: 'auth/callback', component: AuthCallback },

  // * Editor de manuales (requiere sesión)
  { path: 'editor', component: MisManuales, canActivate: [authGuard] },
  { path: 'editor/nuevo', component: ManualForm, canActivate: [authGuard] },
  { path: 'editor/:manual_code/editar', component: ManualForm, canActivate: [authGuard] },
  { path: 'editor/:manual_code', component: ManualEditor, canActivate: [authGuard] },

  { path: '**', redirectTo: '' },
];

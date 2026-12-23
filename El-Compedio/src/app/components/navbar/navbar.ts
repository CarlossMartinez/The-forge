import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth-service';
import { SelectorTema } from '../selector-tema/selector-tema';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive, SelectorTema],
  templateUrl: './navbar.html',
})
export class Navbar {
  auth = inject(AuthService);

  constructor() {
    // Si ya había token de antes, cargo el usuario para pintar su avatar
    this.auth.cargarUsuario().subscribe();
  }
}

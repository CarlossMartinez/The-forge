import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Navbar } from './components/navbar/navbar';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, Navbar],
  template: `
    <app-navbar />
    <main class="mx-auto max-w-6xl px-4 py-8">
      <router-outlet></router-outlet>
    </main>
  `
})
export class App {}

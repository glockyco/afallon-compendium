// The map needs the data loader at once. SvelteKit preloads only the static imports of a route, and it skips a module that
// it first meets as a dynamic import, as in `clientMapLoader`. This separate file makes the page preload the loader.
import '$lib/map-data';

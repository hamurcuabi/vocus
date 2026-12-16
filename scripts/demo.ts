import '../src/lib/app-settings';
import { addDemoApp, DEMO_ID } from '../src/lib/demo';

const added = addDemoApp();
console.log(`${added ? 'Demo app added' : 'The demo app is already there'}: http://localhost:3000/projects/${DEMO_ID}/summary`);

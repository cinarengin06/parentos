import './reader';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { Planner, demoStore } from '../../apps/mobile/src/Planner';
createRoot(document.getElementById('app')).render(<Planner demo store={demoStore()} />);

import { HashRouter, Routes, Route } from 'react-router-dom';
import { useEffect } from 'react';
import { WorkoutProvider } from './context/WorkoutContext';
import BottomNav from './components/BottomNav';
import RestTimerBanner from './components/RestTimerBanner';
import HomeScreen from './screens/HomeScreen';
import ExercisesScreen from './screens/ExercisesScreen';
import TemplatesScreen from './screens/TemplatesScreen';
import WorkoutScreen from './screens/WorkoutScreen';
import SummaryScreen from './screens/SummaryScreen';
import HistoryScreen from './screens/HistoryScreen';
import VolumeScreen from './screens/VolumeScreen';
import SettingsScreen from './screens/SettingsScreen';
import CoachScreen from './screens/CoachScreen';
import { seedIfEmpty, migrateExercises, seedJeffNippardTemplates, seedJeffNippardSplitTemplates, seedDayABCTemplates, migrateDumbbellToPerHand } from './storage/storage';

function AppInner() {
  return (
    <>
      <div className="screen">
        <Routes>
          <Route path="/"          element={<HomeScreen />} />
          <Route path="/exercises" element={<ExercisesScreen />} />
          <Route path="/templates" element={<TemplatesScreen />} />
          <Route path="/workout"          element={<WorkoutScreen />} />
          <Route path="/workout/summary" element={<SummaryScreen />} />
          <Route path="/history"         element={<HistoryScreen />} />
          <Route path="/volume"    element={<VolumeScreen />} />
          <Route path="/settings"  element={<SettingsScreen />} />
          <Route path="/coach"     element={<CoachScreen />} />
        </Routes>
      </div>
      <RestTimerBanner />
      <BottomNav />
    </>
  );
}

export default function App() {
  useEffect(() => {
    // Ask iOS/Safari to mark this origin's storage as persistent so it isn't
    // evicted silently when the service worker updates or storage is low.
    navigator.storage?.persist?.();
    seedIfEmpty(); migrateExercises(); migrateDumbbellToPerHand(); seedJeffNippardTemplates(); seedJeffNippardSplitTemplates(); seedDayABCTemplates();
  }, []);

  return (
    <HashRouter>
      <WorkoutProvider>
        <AppInner />
      </WorkoutProvider>
    </HashRouter>
  );
}

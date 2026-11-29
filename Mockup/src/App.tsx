import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { ErpPortal } from './components/erp/ErpPortal';
import { StaffLoginScreen } from './components/erp/StaffLoginScreen';
import { DocumentPreviewModal } from './components/documents/DocumentPreviewModal';

const AppContent: React.FC = () => {
  const { state } = useApp();

  if (!state.currentUser) {
    return <StaffLoginScreen />;
  }

  return (
    <>
      <ErpPortal />
      <DocumentPreviewModal />
    </>
  );
};

export function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default App;

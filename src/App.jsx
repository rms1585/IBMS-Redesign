import { Routes, Route, Navigate } from 'react-router-dom';
import DashboardLayout from './layouts/DashboardLayout';
import { RequireLogin } from './SessionContext';
import CfMobileApp, { MobileHome, MobileManifest, MobileManifests, MobileApprovals, MobileTrucks, MobileBills, MobileAlerts, MobileSoon, MobileProfile } from './mobile/CfMobile';
import ImporterMobileApp, { ImporterAlerts, ImporterBills, ImporterHome, ImporterManifest, ImporterManifests, ImporterProfile, MobileLogin, MobileLoginApp } from './mobile/ImporterMobile';
import useAutoHideScrollbars from './hooks/useAutoHideScrollbars';
import Home from './pages/Home';
import PortOperations from './pages/PortOperations';
import PortOperationsTv from './pages/PortOperationsTv';
import CfPortal, { CfAlerts, CfApprovals, CfBills, CfHome, CfManifests, CfProfile, CfTrucksPage } from './pages/portals/CfPortal';
import CfManifest from './pages/portals/CfManifest';
import ImporterPortal, * as Importer from './pages/portals/ImporterPortal';
import ImporterPortalManifest from './pages/portals/ImporterManifest';
import { PortalShell } from './pages/portals/shared';
import Manifests from './pages/Manifests';
import GateWorkbench from './pages/GateWorkbench';
import Weighbridge from './pages/Weighbridge';
import Posting from './pages/Posting';
import Warehousing from './pages/Warehousing';
import Transshipment from './pages/Transshipment';
import Billing from './pages/Billing';
import PlatformSetup from './pages/PlatformSetup';
import PortSetup from './pages/PortSetup';
import WarehouseLayout from './pages/WarehouseLayout';
import StorageRules from './pages/StorageRules';
import Routing from './pages/Routing';
import VehicleClasses from './pages/VehicleClasses';
import Equipment from './pages/Equipment';
import Charges from './pages/Charges';
import Technical from './pages/Technical';
import Roles from './pages/Roles';
import Users from './pages/Users';
import Inbox from './pages/Inbox';
import RailCargo from './pages/RailCargo';
import Passenger from './pages/Passenger';
import Exceptions from './pages/Exceptions';
import AuditLog from './pages/AuditLog';
import InlandGate from './pages/InlandGate';
import CustomsWorkspace from './pages/CustomsWorkspace';
import ExternalStatus from './pages/ExternalStatus';
import Licences from './pages/Licences';
import Outage from './pages/Outage';

export default function App() {
  useAutoHideScrollbars();
  return (
    <Routes>
      {/* The C&F portal as a phone app, outside the web layout (product owner, 2026-12-09). */}
      <Route path="cf-mobile" element={<CfMobileApp />}>
        <Route index element={<MobileHome />} />
        <Route path="home/approvals" element={<MobileApprovals />} />
        <Route path="manifests" element={<MobileManifests />} />
        <Route path="manifests/:manifestId" element={<MobileManifest />} />
        <Route path="trucks" element={<MobileTrucks />} />
        <Route path="bills" element={<MobileBills />} />
        <Route path="alerts" element={<MobileAlerts />} />
        <Route path="profile" element={<MobileProfile />} />
      </Route>
      {/* One sign-in screen for both phone apps, then the importer app (product owner, 2026-12-14). */}
      <Route path="mobile" element={<MobileLoginApp />}>
        <Route index element={<MobileLogin />} />
      </Route>
      <Route path="importer-mobile" element={<ImporterMobileApp />}>
        <Route index element={<ImporterHome />} />
        <Route path="manifests" element={<ImporterManifests />} />
        <Route path="manifests/:manifestId" element={<ImporterManifest />} />
        <Route path="bills" element={<ImporterBills />} />
        <Route path="alerts" element={<ImporterAlerts />} />
        <Route path="profile" element={<ImporterProfile />} />
      </Route>
      {/* The TV display of Port operations fills the screen, with no navigation around it. */}
      <Route path="operations/tv" element={<PortOperationsTv />} />
      <Route element={<RequireLogin />}>
      <Route element={<DashboardLayout />}>
        <Route index element={<Home />} />
        {/* The earlier tabbed dashboard is hidden; its address opens the new Dashboard (product owner, 2026-12-13). */}
        <Route path="dashboard" element={<Navigate to="/operations" replace />} />
        <Route path="operations" element={<PortOperations />} />
        <Route path="cf-portal" element={<PortalShell base="/cf-portal" />}>
          <Route element={<CfPortal />}>
            <Route index element={<CfHome />} />
            <Route path="manifests" element={<CfManifests />} />
            <Route path="trucks" element={<CfTrucksPage />} />
            <Route path="bills" element={<CfBills />} />
            <Route path="alerts" element={<CfAlerts />} />
            <Route path="profile" element={<CfProfile />} />
          </Route>
          <Route path="approvals" element={<CfApprovals />} />
          <Route path="manifests/:manifestId" element={<CfManifest />} />
        </Route>
        <Route path="trader-portal" element={<PortalShell base="/trader-portal" />}>
          <Route element={<ImporterPortal />}>
            <Route index element={<Importer.ImporterHome />} />
            <Route path="manifests" element={<Importer.ImporterManifests />} />
            <Route path="bills" element={<Importer.ImporterBills />} />
            <Route path="alerts" element={<Importer.ImporterAlerts />} />
            <Route path="profile" element={<Importer.ImporterProfile />} />
          </Route>
          <Route path="manifests/:manifestId" element={<ImporterPortalManifest />} />
        </Route>
        <Route path="manifests" element={<Manifests />} />
        <Route path="manifests/:manifestId" element={<Manifests />} />
        <Route path="border-gate" element={<GateWorkbench />} />
        <Route path="inland-gate" element={<InlandGate />} />
        <Route path="customs" element={<CustomsWorkspace />} />
        <Route path="external" element={<ExternalStatus />} />
        <Route path="licences" element={<Licences />} />
        <Route path="weighbridge" element={<Weighbridge />} />
        <Route path="posting" element={<Posting />} />
        <Route path="warehousing" element={<Warehousing />} />
        <Route path="transshipment" element={<Transshipment />} />
        <Route path="billing" element={<Billing />} />
        <Route path="platform" element={<PlatformSetup />} />
        <Route path="port-setup" element={<PortSetup />} />
        <Route path="warehouse-layout" element={<WarehouseLayout />} />
        <Route path="storage-rules" element={<StorageRules />} />
        <Route path="routing" element={<Routing />} />
        <Route path="vehicle-classes" element={<VehicleClasses />} />
        <Route path="equipment" element={<Equipment />} />
        <Route path="charges" element={<Charges />} />
        <Route path="technical" element={<Technical />} />
        <Route path="roles" element={<Roles />} />
        <Route path="users" element={<Users />} />
        <Route path="inbox" element={<Inbox />} />
        <Route path="audit" element={<AuditLog />} />
        <Route path="back-entry" element={<Outage />} />
        {/* The Exit Pass and Part delivery screens are replaced by the inland gate and the Delivery Request (M2 3.4.10). */}
        <Route path="exit-pass" element={<Navigate to="/inland-gate" replace />} />
        <Route path="part-delivery" element={<Navigate to="/cf-portal" replace />} />
        {/* Folded into their parent modules (M2 Annex 24.12); old links open the matching view. */}
        <Route path="vehicle-terminal" element={<Navigate to="/posting?view=terminal" replace />} />
        <Route path="auction" element={<Navigate to="/warehousing?view=aging" replace />} />
        <Route path="export" element={<Navigate to="/inland-gate" replace />} />
        <Route path="rail" element={<RailCargo />} />
        <Route path="passenger" element={<Passenger />} />
        <Route path="exceptions" element={<Exceptions />} />
        <Route path="truck-queue" element={<Navigate to="/posting" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
      </Route>
    </Routes>
  );
}

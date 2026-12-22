import { forwardRef } from 'react';
import { Box } from '@mui/material';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Add01Icon, Layers01Icon, Location01Icon, MinusSignIcon, Analytics01Icon, AnalyticsDownIcon, AnalyticsUpIcon, ArrowDataTransferHorizontalIcon, ArrowDown01Icon,
  ArrowLeft01Icon, ArrowRight01Icon, ArrowUpRight01Icon, Briefcase01Icon, Bus01Icon, Cancel01Icon, CancelCircleIcon, Cash01Icon, CheckListIcon,
  CheckmarkCircle02Icon, Clock01Icon, ContainerTruck02Icon, CreditCardIcon, DashboardCircleIcon, DashboardSquare01Icon, DeliveryTruck01Icon,
  DocumentValidationIcon, Download01Icon, FileUploadIcon, ForkliftIcon, Globe02Icon, GridViewIcon, Home01Icon, InboxIcon, JusticeScale01Icon,
  Invoice01Icon, LockIcon, Menu01Icon, Moon02Icon, MoreHorizontalIcon, MoreVerticalIcon, Notification01Icon, Notification03Icon,
  SmartPhone01Icon, Camera01Icon, IdentityCardIcon, Call02Icon,
  Plug01Icon, Route01Icon, ScanIcon, Search01Icon, SignpostIcon, SlidersHorizontalIcon, StopWatchIcon, Store01Icon, Sun03Icon,
  Tick02Icon, Train01Icon, SentIcon, SquareParkingIcon, FilterIcon, Tv01Icon, Logout01Icon, InformationCircleIcon, Alert02Icon, WifiDisconnected01Icon, FullScreenIcon, TranslateIcon, Shield01Icon, UnavailableIcon, UserGroupIcon, UserShield01Icon, Video01Icon, WarehouseIcon, WeightScaleIcon,
  ArrowUpDownIcon, ViewIcon, ViewOffSlashIcon, ReceiptDollarIcon, FolderOpenIcon, File01Icon, SortingAZ01Icon, SortingZA01Icon, SortingOneNineIcon, SortingNineOneIcon,
  AnchorIcon, AuctionIcon, Calendar03Icon, Car01Icon, Copy01Icon, FileEditIcon, FileNotFoundIcon, Files01Icon, Flag02Icon, LaborIcon, LeftToRightListNumberIcon, Logout03Icon, MapsIcon, Megaphone01Icon, PackageIcon, PassportIcon, PencilEdit02Icon, UserCheck01Icon, UserMultipleIcon, WorkHistoryIcon, Task01Icon,
} from '@hugeicons/core-free-icons';

// Icons follow the IBMS Figma design system: Hugeicons, Stroke Rounded, 1.5px stroke.
// Each export keeps the name and props (fontSize, color, sx) of the MUI icon it replaced.

const sizes = { small: 20, medium: 24, large: 35, inherit: 'inherit' };

const paletteColor = (color) => {
  if (!color || color === 'inherit') return undefined;
  if (color === 'disabled') return 'text.disabled';
  if (color === 'action') return 'action.active';
  return `${color}.main`;
};

function createIcon(icon, displayName) {
  const Icon = forwardRef(function Icon({ fontSize = 'medium', color, sx, strokeWidth = 1.5, ...rest }, ref) {
    return (
      <Box
        component="span"
        ref={ref}
        aria-hidden="true"
        {...rest}
        sx={{
          display: 'inline-flex',
          flexShrink: 0,
          width: '1em',
          height: '1em',
          fontSize: typeof fontSize === 'number' ? fontSize : sizes[fontSize],
          color: paletteColor(color),
          '& > svg': { width: '1em', height: '1em' },
          ...sx,
        }}
      >
        <HugeiconsIcon icon={icon} size={24} strokeWidth={strokeWidth} color="currentColor" />
      </Box>
    );
  });
  Icon.displayName = displayName;
  return Icon;
}

export const AccessTimeRoundedIcon = createIcon(Clock01Icon, 'AccessTimeRoundedIcon');
export const AddRoundedIcon = createIcon(Add01Icon, 'AddRoundedIcon');
export const RemoveRoundedIcon = createIcon(MinusSignIcon, 'RemoveRoundedIcon');
export const LayersRoundedIcon = createIcon(Layers01Icon, 'LayersRoundedIcon');
export const LocationOnRoundedIcon = createIcon(Location01Icon, 'LocationOnRoundedIcon');
export const AdminPanelSettingsRoundedIcon = createIcon(UserShield01Icon, 'AdminPanelSettingsRoundedIcon');
export const AltRouteRoundedIcon = createIcon(Route01Icon, 'AltRouteRoundedIcon');
export const BlockRoundedIcon = createIcon(UnavailableIcon, 'BlockRoundedIcon');
export const BusinessCenterRoundedIcon = createIcon(Briefcase01Icon, 'BusinessCenterRoundedIcon');
export const CancelRoundedIcon = createIcon(CancelCircleIcon, 'CancelRoundedIcon');
export const CheckRoundedIcon = createIcon(Tick02Icon, 'CheckRoundedIcon');
export const CheckCircleRoundedIcon = createIcon(CheckmarkCircle02Icon, 'CheckCircleRoundedIcon');
export const ChevronLeftRoundedIcon = createIcon(ArrowLeft01Icon, 'ChevronLeftRoundedIcon');
export const TvRoundedIcon = createIcon(Tv01Icon, 'TvRoundedIcon');
export const LogoutRoundedIcon = createIcon(Logout01Icon, 'LogoutRoundedIcon');
export const NorthEastRoundedIcon = createIcon(ArrowUpRight01Icon, 'NorthEastRoundedIcon');
export const ChevronRightRoundedIcon = createIcon(ArrowRight01Icon, 'ChevronRightRoundedIcon');
export const CloseRoundedIcon = createIcon(Cancel01Icon, 'CloseRoundedIcon');
export const DarkModeOutlinedIcon = createIcon(Moon02Icon, 'DarkModeOutlinedIcon');
export const DirectionsBusRoundedIcon = createIcon(Bus01Icon, 'DirectionsBusRoundedIcon');
export const FileDownloadOutlinedIcon = createIcon(Download01Icon, 'FileDownloadOutlinedIcon');
export const GridViewRoundedIcon = createIcon(GridViewIcon, 'GridViewRoundedIcon');
export const HistoryRoundedIcon = createIcon(Clock01Icon, 'HistoryRoundedIcon');
export const HomeRoundedIcon = createIcon(Home01Icon, 'HomeRoundedIcon');
export const InboxOutlinedIcon = createIcon(InboxIcon, 'InboxOutlinedIcon');
export const InboxRoundedIcon = createIcon(InboxIcon, 'InboxRoundedIcon');
export const InsightsRoundedIcon = createIcon(Analytics01Icon, 'InsightsRoundedIcon');
export const KeyboardArrowDownRoundedIcon = createIcon(ArrowDown01Icon, 'KeyboardArrowDownRoundedIcon');
export const LightModeOutlinedIcon = createIcon(Sun03Icon, 'LightModeOutlinedIcon');
export const LocalShippingRoundedIcon = createIcon(ContainerTruck02Icon, 'LocalShippingRoundedIcon');
export const LockOutlinedIcon = createIcon(LockIcon, 'LockOutlinedIcon');
export const MenuRoundedIcon = createIcon(Menu01Icon, 'MenuRoundedIcon');
export const MoreHorizRoundedIcon = createIcon(MoreHorizontalIcon, 'MoreHorizRoundedIcon');
export const MoreVertRoundedIcon = createIcon(MoreVerticalIcon, 'MoreVertRoundedIcon');
export const NotificationsActiveRoundedIcon = createIcon(Notification03Icon, 'NotificationsActiveRoundedIcon');
export const NotificationsNoneRoundedIcon = createIcon(Notification01Icon, 'NotificationsNoneRoundedIcon');
export const PaymentsRoundedIcon = createIcon(CreditCardIcon, 'PaymentsRoundedIcon');
export const CreditCardRoundedIcon = createIcon(CreditCardIcon, 'CreditCardRoundedIcon');
export const DescriptionRoundedIcon = createIcon(File01Icon, 'DescriptionRoundedIcon');
export const SmartphoneRoundedIcon = createIcon(SmartPhone01Icon, 'SmartphoneRoundedIcon');
export const PeopleAltRoundedIcon = createIcon(UserGroupIcon, 'PeopleAltRoundedIcon');
export const PrecisionManufacturingRoundedIcon = createIcon(ForkliftIcon, 'PrecisionManufacturingRoundedIcon');
export const PublicRoundedIcon = createIcon(Globe02Icon, 'PublicRoundedIcon');
export const ReceiptLongRoundedIcon = createIcon(DocumentValidationIcon, 'ReceiptLongRoundedIcon');
export const RequestQuoteRoundedIcon = createIcon(Invoice01Icon, 'RequestQuoteRoundedIcon');
export const RuleRoundedIcon = createIcon(CheckListIcon, 'RuleRoundedIcon');
export const RvHookupRoundedIcon = createIcon(DeliveryTruck01Icon, 'RvHookupRoundedIcon');
export const ScaleRoundedIcon = createIcon(WeightScaleIcon, 'ScaleRoundedIcon');
export const BalanceRoundedIcon = createIcon(JusticeScale01Icon, 'BalanceRoundedIcon');
export const ScanRoundedIcon = createIcon(ScanIcon, 'ScanRoundedIcon');
export const SearchRoundedIcon = createIcon(Search01Icon, 'SearchRoundedIcon');
export const SettingsEthernetRoundedIcon = createIcon(Plug01Icon, 'SettingsEthernetRoundedIcon');
export const SignpostRoundedIcon = createIcon(SignpostIcon, 'SignpostRoundedIcon');
export const StorefrontRoundedIcon = createIcon(Store01Icon, 'StorefrontRoundedIcon');
export const SyncAltRoundedIcon = createIcon(ArrowDataTransferHorizontalIcon, 'SyncAltRoundedIcon');
export const TimerOutlinedIcon = createIcon(StopWatchIcon, 'TimerOutlinedIcon');
export const TrainRoundedIcon = createIcon(Train01Icon, 'TrainRoundedIcon');
export const TrendingDownRoundedIcon = createIcon(AnalyticsDownIcon, 'TrendingDownRoundedIcon');
export const TrendingUpRoundedIcon = createIcon(AnalyticsUpIcon, 'TrendingUpRoundedIcon');
export const TuneRoundedIcon = createIcon(SlidersHorizontalIcon, 'TuneRoundedIcon');
export const UploadFileRoundedIcon = createIcon(FileUploadIcon, 'UploadFileRoundedIcon');
export const VideocamOutlinedIcon = createIcon(Video01Icon, 'VideocamOutlinedIcon');
export const VideocamRoundedIcon = createIcon(Video01Icon, 'VideocamRoundedIcon');
export const ViewQuiltRoundedIcon = createIcon(DashboardSquare01Icon, 'ViewQuiltRoundedIcon');
export const WarehouseRoundedIcon = createIcon(WarehouseIcon, 'WarehouseRoundedIcon');
export const InfoOutlinedIcon = createIcon(InformationCircleIcon, 'InfoOutlinedIcon');
export const WarningAmberRoundedIcon = createIcon(Alert02Icon, 'WarningAmberRoundedIcon');
export const CloudOffRoundedIcon = createIcon(WifiDisconnected01Icon, 'CloudOffRoundedIcon');
export const FullscreenRoundedIcon = createIcon(FullScreenIcon, 'FullscreenRoundedIcon');
export const TranslateRoundedIcon = createIcon(TranslateIcon, 'TranslateRoundedIcon');
export const ShieldRoundedIcon = createIcon(Shield01Icon, 'ShieldRoundedIcon');
// Posting and holding area tabs (2026-12-15). Task01 rather than ClipboardList: that one draws its clipboard as a
// filled shape, so it looked bolder than every other line icon (product owner, 2026-12-22).
export const AssignPostingIcon = createIcon(Task01Icon, 'AssignPostingIcon');
// Every journey at once on the Dashboard: an overview of tiles, unused elsewhere so it means only that.
export const AllJourneysIcon = createIcon(DashboardCircleIcon, 'AllJourneysIcon');
export const ProposedIcon = createIcon(SentIcon, 'ProposedIcon');
export const HoldingAreaIcon = createIcon(SquareParkingIcon, 'HoldingAreaIcon');
export const FilterListRoundedIcon = createIcon(FilterIcon, 'FilterListRoundedIcon');

// Table header sorting (product owner, 2026-12-15).
export const SortUnsortedIcon = createIcon(ArrowUpDownIcon, 'SortUnsortedIcon');
export const SortAZIcon = createIcon(SortingAZ01Icon, 'SortAZIcon');
export const SortZAIcon = createIcon(SortingZA01Icon, 'SortZAIcon');
export const Sort19Icon = createIcon(SortingOneNineIcon, 'Sort19Icon');
export const Sort91Icon = createIcon(SortingNineOneIcon, 'Sort91Icon');

// Billing and payment tabs (product owner, 2026-12-15).
export const BillsTabIcon = createIcon(ReceiptDollarIcon, 'BillsTabIcon');
export const PaymentCasesTabIcon = createIcon(FolderOpenIcon, 'PaymentCasesTabIcon');
export const CustomsRefTabIcon = createIcon(File01Icon, 'CustomsRefTabIcon');

// Show or hide a typed password.
export const VisibilityRoundedIcon = createIcon(ViewIcon, 'VisibilityRoundedIcon');
export const VisibilityOffRoundedIcon = createIcon(ViewOffSlashIcon, 'VisibilityOffRoundedIcon');

// Phone apps and portals.
export const PhotoCameraRoundedIcon = createIcon(Camera01Icon, 'PhotoCameraRoundedIcon');
export const BadgeRoundedIcon = createIcon(IdentityCardIcon, 'BadgeRoundedIcon');
export const PhoneRoundedIcon = createIcon(Call02Icon, 'PhoneRoundedIcon');

// First-level tabs everywhere get an icon, like Posting, Billing and the Dashboard (product owner, 2026-12-22).
export const AllManifestsTabIcon = createIcon(Files01Icon, 'AllManifestsTabIcon');
export const OpenRecordsTabIcon = createIcon(FolderOpenIcon, 'OpenRecordsTabIcon');
export const ManageTabIcon = createIcon(ArrowDataTransferHorizontalIcon, 'ManageTabIcon');
export const HistoryTabIcon = createIcon(WorkHistoryIcon, 'HistoryTabIcon');
export const WarehouseManageTabIcon = createIcon(WarehouseIcon, 'WarehouseManageTabIcon');
export const WarehouseViewTabIcon = createIcon(MapsIcon, 'WarehouseViewTabIcon');
export const AuctionTabIcon = createIcon(AuctionIcon, 'AuctionTabIcon');
export const HoldsTabIcon = createIcon(LockIcon, 'HoldsTabIcon');
export const WeightFlagsTabIcon = createIcon(WeightScaleIcon, 'WeightFlagsTabIcon');
export const CoApprovalsTabIcon = createIcon(UserCheck01Icon, 'CoApprovalsTabIcon');
export const ReweighTabIcon = createIcon(Flag02Icon, 'ReweighTabIcon');
export const TrucksTabIcon = createIcon(DeliveryTruck01Icon, 'TrucksTabIcon');
export const PassengersTabIcon = createIcon(UserGroupIcon, 'PassengersTabIcon');
export const TariffTabIcon = createIcon(Invoice01Icon, 'TariffTabIcon');
export const ProductsTabIcon = createIcon(PackageIcon, 'ProductsTabIcon');
export const VehicleTypesTabIcon = createIcon(Car01Icon, 'VehicleTypesTabIcon');
export const AgenciesTabIcon = createIcon(Briefcase01Icon, 'AgenciesTabIcon');
export const TradersTabIcon = createIcon(Store01Icon, 'TradersTabIcon');
export const HolidaysTabIcon = createIcon(Calendar03Icon, 'HolidaysTabIcon');
export const PortsTabIcon = createIcon(AnchorIcon, 'PortsTabIcon');
export const ActiveTabIcon = createIcon(CheckmarkCircle02Icon, 'ActiveTabIcon');
export const WaitingTabIcon = createIcon(Clock01Icon, 'WaitingTabIcon');
export const DraftsTabIcon = createIcon(PencilEdit02Icon, 'DraftsTabIcon');
export const EquipmentTabIcon = createIcon(ForkliftIcon, 'EquipmentTabIcon');
export const LabourTabIcon = createIcon(LaborIcon, 'LabourTabIcon');
export const AllRolesTabIcon = createIcon(UserMultipleIcon, 'AllRolesTabIcon');
export const TemplatesTabIcon = createIcon(Copy01Icon, 'TemplatesTabIcon');
export const LocalRolesTabIcon = createIcon(Location01Icon, 'LocalRolesTabIcon');
export const DeclarationsTabIcon = createIcon(Megaphone01Icon, 'DeclarationsTabIcon');
export const FormRangesTabIcon = createIcon(LeftToRightListNumberIcon, 'FormRangesTabIcon');
export const BackEntryTabIcon = createIcon(FileEditIcon, 'BackEntryTabIcon');
export const MissingFormsTabIcon = createIcon(FileNotFoundIcon, 'MissingFormsTabIcon');
export const ExceptionsTabIcon = createIcon(Alert02Icon, 'ExceptionsTabIcon');
export const ExitReviewTabIcon = createIcon(Logout03Icon, 'ExitReviewTabIcon');
export const ReportTabIcon = createIcon(Analytics01Icon, 'ReportTabIcon');
export const BusDeskTabIcon = createIcon(Bus01Icon, 'BusDeskTabIcon');
export const CheckPointTabIcon = createIcon(PassportIcon, 'CheckPointTabIcon');
export const ReconcileTabIcon = createIcon(Cash01Icon, 'ReconcileTabIcon');

import {
  Banknote,
  Boxes,
  Briefcase,
  Car,
  CarFront,
  Cog,
  FolderOpen,
  Factory,
  HardHat,
  House,
  LandPlot,
  Landmark,
  Map,
  ReceiptText,
  ShoppingCart,
  Store,
  Wallet,
  type LucideIcon,
} from 'lucide-react-native';

/** One icon per product, keyed by the server's product acronym. */
const BY_ACRONYM: Record<string, LucideIcon> = {
  BL: Briefcase, // Business Loan
  CRF: Car, // Car Refinance
  CP: Store, // Commercial Purchase
  CF: HardHat, // Construction Finance
  CL: ShoppingCart, // Consumer Loan
  HL: House, // Housing Loan
  IP: Factory, // Industrial Purchase
  LP: Map, // Land Purchase
  LRD: ReceiptText, // Lease Rental Discounting
  LAP: Landmark, // Loan Against Property
  ML: Cog, // Machinery Loan
  OD: Wallet, // Overdraft
  PP: LandPlot, // Plot Purchase
  TL: Banknote, // Term Loan
  UDF: Boxes, // Unsold Inventory Finance
  URL: CarFront, // Used Car Loan
};

/** The icon for a file's product; the folder icon for a product that has none yet. */
export const productIcon = (file: { product_acronym: string }): LucideIcon =>
  BY_ACRONYM[file.product_acronym?.toUpperCase()] ?? FolderOpen;

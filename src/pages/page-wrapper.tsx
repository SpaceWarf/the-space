import { Header } from "../components/header";

type OwnProps = {
  children?: React.ReactNode;
};

export function PageWrapper({ children }: OwnProps) {
  return (
    <div className="page-wrapper">
      <Header />
      <div className="page-wrapper__content">{children}</div>
    </div>
  );
}

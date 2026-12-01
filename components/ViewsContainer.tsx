import styled from "styled-components";
import { theme } from "@/components/theme";

export const ViewsContainer = styled.main`
  box-sizing: border-box;
  width: 100%;
  max-width: none;
  margin: 80px auto;
  padding: 0 clamp(16px, 4vw, 48px);

  @media (max-width: ${theme.MOBILE_WIDTH}) {
    margin: 24px auto;
  }
`;

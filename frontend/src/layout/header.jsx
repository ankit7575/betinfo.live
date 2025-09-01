// src/layout/AppLayout.jsx

import React, { useState } from "react";
import { Layout, Button, Drawer, Dropdown, Menu } from "antd";
import styled, { createGlobalStyle } from "styled-components";
import { MenuOutlined, DownOutlined } from "@ant-design/icons";
import logo from "../assets/logo.png";
import CoinCountdown from '../pages/CoinCountdown';

const { Header } = Layout;

// --- Global override for AntD dropdown menu background & remove borders ---
const GlobalStyles = createGlobalStyle`
  .ant-dropdown-menu {
    background: #000 !important;
    border: none !important;
  }
  .ant-dropdown-menu-item {
    padding: 8px 16px !important;
  }
`;

// --- Styled Components ---
const StyledHeader = styled(Header)`
  position: fixed;
  top: 0;
  width: 100%;
  z-index: 1000;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 20px;
  background: #000;
  border-bottom: 1px solid #555;
  height: 55px;

  @media (max-width: 768px) {
    padding: 4px 12px;
    height: 42px;
  }
`;

const LogoContainer = styled.div`
  display: flex;
  align-items: center;
`;

const NavContainer = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;

  @media (max-width: 768px) {
    display: none;
  }
`;

const MobileMenuIcon = styled(MenuOutlined)`
  font-size: 25px;
  cursor: pointer;
  color: #fff;
  display: none;

  @media (max-width: 768px) {
    display: block;
  }
`;

const StyledButton = styled(Button)`
  border-radius: 25px;
  font-size: 13px;
  font-weight: 600;
  padding: 2px 10px;
  height: 28px;
  background: #3f8b98;
  color: #fff;
  border: none;
  margin-left: 8px;

  &:hover,
  &:focus,
  &:active {
    background: #3f8b98 !important;
    color: #fff !important;
  }
`;

const StyledLink = styled.span`
  font-size: 16px;
  font-weight: 500;
  color: #fff;
  cursor: pointer;
  user-select: none;
  transition: color 0.2s;

  &:hover {
    color: #6afcff;
  }
`;

// A wrapper for dropdown menu items
const MenuItem = styled.span`
  color: #fff;
  display: block;
  transition: color 0.2s, background 0.2s;
  &:hover {
    color: #6afcff;
    background: rgba(255, 255, 255, 0.05);
  }
`;

export default function AppLayout() {
  const [drawerVisible, setDrawerVisible] = useState(false);

  // full-page navigation
  const go = (path) => window.location.href = path;

  // Dropdown menu for “Matches”
  const matchesMenu = (
    <Menu selectable={false}>
      <Menu.Item key="cricket" onClick={() => go("/cricket")}>
        <MenuItem>Cricket</MenuItem>
      </Menu.Item>
      <Menu.Item key="soccer" onClick={() => go("/soccer")}>
        <MenuItem>Soccer</MenuItem>
      </Menu.Item>
      <Menu.Item key="tennis" onClick={() => go("/tennis")}>
        <MenuItem>Tennis</MenuItem>
      </Menu.Item>
    </Menu>
  );

  return (
    <>
      <GlobalStyles />

      <Layout style={{ paddingTop: 55, background: "transparent" }}>
        <StyledHeader>
          <LogoContainer>
            <img
              src={logo}
              alt="Logo"
              width="110"
              height="28"
              style={{ cursor: "pointer", objectFit: "contain" }}
              onClick={() => go("/")}
            />
          </LogoContainer>

          <NavContainer>
            <StyledLink onClick={() => go("/")}>Home</StyledLink>
            <StyledLink onClick={() => go("/about")}>About</StyledLink>
            <StyledLink onClick={() => go("/contact")}>Contact</StyledLink>

            <Dropdown overlay={matchesMenu} trigger={['hover']}>
              <StyledLink>
                Matches <DownOutlined style={{ fontSize: '0.75em' }}/>
              </StyledLink>
            </Dropdown>

            <StyledLink onClick={() => go("/tutorial")}>Tutorial</StyledLink>
            <StyledButton onClick={() => go("/account")}>Account</StyledButton>
            <CoinCountdown />
          </NavContainer>

          <MobileMenuIcon onClick={() => setDrawerVisible(true)} />

          <Drawer
            placement="right"
            closable={false}
            onClose={() => setDrawerVisible(false)}
            open={drawerVisible}
            width={180}
            bodyStyle={{ padding: '12px', background: '#000' }}
          >
            {[
              { label: "Home", path: "/" },
              { label: "About", path: "/about" },
              { label: "Contact", path: "/contact" },
              { label: "Tutorial", path: "/tutorial" },
            ].map(({ label, path }) => (
              <StyledLink
                key={path}
                style={{ display: 'block', margin: '12px 0' }}
                onClick={() => { setDrawerVisible(false); go(path); }}
              >
                {label}
              </StyledLink>
            ))}

            <div style={{ margin: '12px 0' }}>
              <StyledLink style={{ display: 'block', marginBottom: 8 }}>
                Matches
              </StyledLink>
              {[
                { label: "Cricket", path: "/cricket" },
                { label: "Soccer", path: "/match?sport=soccer" },
                { label: "Tennis", path: "/match?sport=tennis" },
              ].map(({ label, path }) => (
                <StyledLink
                  key={path}
                  style={{ marginLeft: 12, display: 'block', margin: '6px 0' }}
                  onClick={() => { setDrawerVisible(false); go(path); }}
                >
                  {label}
                </StyledLink>
              ))}
            </div>

            <StyledButton
              block
              style={{ marginTop: 12 }}
              onClick={() => { setDrawerVisible(false); go("/account"); }}
            >
              Account
            </StyledButton>
          </Drawer>
        </StyledHeader>
      </Layout>
    </>
  );
}

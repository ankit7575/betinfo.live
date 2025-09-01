// src/components/Footer.jsx
import React from 'react';
import { Layout } from 'antd';
import styled from 'styled-components';
import {
  FaFacebookF,
  FaInstagram,
  FaYoutube,
  FaLinkedinIn,
  FaEnvelope,
  FaMapMarkerAlt,
} from 'react-icons/fa';
import logo from '../assets/logo.png';

const { Footer } = Layout;

const StyledFooter = styled(Footer)`
  background: #000;
  border-top: 1px solid #555;
  padding: 40px 20px;
  color: #fff;
`;

const FooterContainer = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 40px;
  justify-content: space-between;
  max-width: 1200px;
  margin: 0 auto;

  @media (max-width: 768px) {
    flex-direction: column;
    gap: 20px;
  }
`;

const Section = styled.div`
  flex: 1;
  min-width: 200px;
`;

const Logo = styled.img`
  width: 120px;
  margin-bottom: 1rem;
  cursor: pointer;
`;

const SocialIcons = styled.div`
  display: flex;
  gap: 12px;
  margin-top: 1rem;

  a {
    color: #fff;
    font-size: 18px;
    transition: color 0.2s;
    &:hover {
      color: #6afcff;
    }
  }
`;

const Title = styled.h4`
  font-size: 1rem;
  font-weight: 600;
  margin-bottom: 1rem;
  text-transform: uppercase;
  color: #6afcff;
`;

const LinkList = styled.ul`
  list-style: none;
  padding: 0;
  margin: 0;

  li {
    margin-bottom: 0.5rem;
  }

  a {
    color: #fff;
    text-decoration: none;
    transition: color 0.2s;
    &:hover {
      color: #6afcff;
    }
  }
`;

const InfoItem = styled.div`
  display: flex;
  align-items: center;
  margin-bottom: 0.75rem;

  svg {
    margin-right: 8px;
  }
  a {
    color: #fff;
    text-decoration: none;
    transition: color 0.2s;
    &:hover {
      color: #6afcff;
    }
  }
`;

const BottomBar = styled.div`
  text-align: center;
  margin-top: 2rem;
  font-size: 0.85rem;
  color: #aaa;
`;

export default function FooterComponent() {
  return (
    <StyledFooter>
      <FooterContainer>
        {/* Logo & Description */}
        <Section>
          <Logo src={logo} alt="Logo" onClick={() => (window.location.href = '/')} />
          <p style={{ lineHeight: 1.5, fontSize: '0.9rem' }}>
            Betting Made Smarter — Powered by Data & Expertise. At BetInfo.Live, we deliver AI-driven,
            real-time sports-betting insights for Cricket, Football & Tennis to help you bet with
            confidence.
          </p>
          <SocialIcons>
            {[
              { href: 'https://facebook.com/...', icon: <FaFacebookF />, label: 'Facebook' },
              { href: 'https://instagram.com/...', icon: <FaInstagram />, label: 'Instagram' },
              { href: 'https://youtube.com/...', icon: <FaYoutube />, label: 'YouTube' },
              { href: 'https://linkedin.com/...', icon: <FaLinkedinIn />, label: 'LinkedIn' },
            ].map((item, i) => (
              <a
                key={i}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={item.label}
              >
                {item.icon}
              </a>
            ))}
          </SocialIcons>
        </Section>

        {/* Quick Links */}
        <Section>
          <Title>Quick Links</Title>
          <LinkList>
            {[
              { label: 'Home', path: '/' },
              { label: 'About', path: '/about' },
              { label: 'Contact', path: '/contact' },
              { label: 'Account', path: '/account' },
            ].map((link, i) => (
              <li key={i}>
                <a href={link.path}>{link.label}</a>
              </li>
            ))}
          </LinkList>
        </Section>

        {/* Office Address */}
        <Section style={{ minWidth: '280px' }}>
          <Title>Office Address</Title>
          <InfoItem>
            <FaMapMarkerAlt />
            <span>BetInfo.Live, UK</span>
          </InfoItem>
          <InfoItem>
            <FaEnvelope />
            <a href="mailto:reachus@Betinfo.live">reachus@Betinfo.live</a>
          </InfoItem>
        </Section>
      </FooterContainer>

      <BottomBar>
        © {new Date().getFullYear()} BetInfo.Live. All rights reserved.
      </BottomBar>
    </StyledFooter>
  );
}

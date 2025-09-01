  // src/pages/Home.jsx
  import React, { useState } from 'react';

  // Layout & sections
  import AppLayout from '../layout';
  import Footer from '../components/Footer';
  import BenefitsSection from '../components/Home/BenefitSection';
  import BannerSlider from '../components/Home/BannerSlider';
  import Solutionsbox from '../components/Product/Section/Solutionsbox';
  import FAQ from '../components/Product/Section/FAQ';
  import Banner2 from '../pages/banner2';
  import Banner3 from '../pages/banner3';
  import Banner4 from '../pages/banner4';
  import SimpleStepsSection from '../components/SimpleStepsSection';

  // Provider-backed UI blocks
  import SportsBar from './home/SportsBar';
  import GenericMatchTable from './home/GenericMatchTable';

  const Home = () => {
    // null = All sports; else keep String sportId
    const [selectedSportId, setSelectedSportId] = useState(null);
    // null = All competitions (wire a competition picker later)
    const [selectedCompetitionId, setSelectedCompetitionId] = useState(null);

    return (
      <>
        <AppLayout />
        <BannerSlider />

        {/* Sports selector */}
        <div className="container-fluid px-2 pt-4 pb-1 mt-2 mb-3">
          <div className="live-tips-card2">
            <SportsBar
              selectedSportId={selectedSportId}
              onSelect={(id) => {
                setSelectedSportId(String(id)); // ensure string
                setSelectedCompetitionId(null); // clear competition on sport change
              }}
              onSelectCompetition={(cid) => setSelectedCompetitionId(cid)}
            />
          </div>
        </div>

        {/* Matches table */}
        <div className="container-fluid px-1">
          <GenericMatchTable
            key={`${selectedSportId || 'all'}-${selectedCompetitionId || 'any'}`}
            sportId={selectedSportId}
            competitionId={selectedCompetitionId}
          />
        </div>

        {/* Rest of homepage */}
        <Banner2 />
        <Solutionsbox />
        <Banner3 />
        <BenefitsSection />
        <Banner4 />
        <FAQ />
        <SimpleStepsSection />
        <Footer />
      </>
    );
  };

  export default Home;

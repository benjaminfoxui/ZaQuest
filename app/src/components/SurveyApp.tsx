import { useState } from 'react';
import { useAccount } from 'wagmi';
import { Header } from './Header';
import { Questionnaire } from './Questionnaire';
import { Results } from './Results';
import '../styles/SurveyApp.css';

export function SurveyApp() {
  const { address } = useAccount();
  const [activeTab, setActiveTab] = useState<'submit' | 'results'>('submit');

  return (
    <div className="survey-app">
      <Header />
      <main className="main-content">
        <div>
          <div className="tab-navigation">
            <nav className="tab-nav">
              <button
                onClick={() => setActiveTab('submit')}
                className={`tab-button ${activeTab === 'submit' ? 'active' : 'inactive'}`}
              >
                Submit Answers
              </button>
              <button
                onClick={() => setActiveTab('results')}
                className={`tab-button ${activeTab === 'results' ? 'active' : 'inactive'}`}
              >
                Results
              </button>
            </nav>
          </div>

          {!address ? (
            <div className="connect-wallet-container">
              <h2 className="connect-wallet-title">Connect your wallet</h2>
              <p className="connect-wallet-description">
                Connect a Sepolia wallet to submit encrypted answers and request public results.
              </p>
            </div>
          ) : null}

          {activeTab === 'submit' && <Questionnaire />}
          {activeTab === 'results' && <Results />}
        </div>
      </main>
    </div>
  );
}

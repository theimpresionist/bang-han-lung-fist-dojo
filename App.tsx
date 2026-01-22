
import React from 'react';
import GameCanvas from './components/GameCanvas';

const App: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#1a1a1a] flex flex-col items-center justify-center overflow-hidden">
      <header className="absolute top-4 w-full text-center pointer-events-none">
        <h1 className="text-[#f9a825] text-xs md:text-lg mb-2 opacity-50">
          BANG HAN LUNG FIST DOJO
        </h1>
        <p className="text-white text-[8px] opacity-30">SUMATRA TIMBER TRIAL</p>
      </header>
      
      <GameCanvas />
      
      <footer className="absolute bottom-4 text-stone-600 text-[8px] tracking-widest">
        &copy; 1994 author: bambang hutagalung - vga 256 colors
      </footer>
    </div>
  );
};

export default App;

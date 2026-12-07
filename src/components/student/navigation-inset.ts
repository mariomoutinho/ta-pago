import { createContext, useContext } from 'react';

/** Espaço rolável necessário para ultrapassar a navegação flutuante do aluno. */
export const BottomNavigationInsetContext = createContext(0);
export const useBottomNavigationInset = () => useContext(BottomNavigationInsetContext);

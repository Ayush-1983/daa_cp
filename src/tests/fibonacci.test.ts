import{describe,it,expect}from'vitest';import{fibonacci}from'../algorithms/fibonacci';
function finish<T>(g:Generator<any,T,void>){let n=g.next();while(!n.done)n=g.next();return n.value}
describe('Fibonacci approaches',()=>{for(const approach of fibonacci)it(`${approach.name} agrees`,()=>{expect(finish(approach.run(10))).toBe(55)})});
